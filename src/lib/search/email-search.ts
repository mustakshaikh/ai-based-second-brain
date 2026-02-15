import { prisma } from "@/lib/db/prisma";
import { SearchResult } from "@/types";

export async function searchEmails(
  userId: string,
  query: string,
  limit: number = 20
): Promise<SearchResult[]> {
  if (!query.trim()) return [];

  const results = await prisma.$queryRawUnsafe<
    {
      id: string;
      subject: string | null;
      sender: string;
      date: Date;
      snippet: string | null;
      score: number;
    }[]
  >(
    `SELECT id, subject, sender, date, left("bodyText", 200) AS snippet,
       ts_rank(
         to_tsvector('english',
           regexp_replace(
             coalesce(subject, '') || ' ' || sender || ' ' || coalesce("bodyText", ''),
             '[^\x01-\x7F]+', ' ', 'g'
           )
         ),
         plainto_tsquery('english', $1)
       ) AS score
     FROM "Email"
     WHERE "userId" = $2
       AND to_tsvector('english',
         regexp_replace(
           coalesce(subject, '') || ' ' || sender || ' ' || coalesce("bodyText", ''),
           '[^\x01-\x7F]+', ' ', 'g'
         )
       ) @@ plainto_tsquery('english', $1)
     ORDER BY score DESC
     LIMIT $3`,
    query,
    userId,
    limit
  );

  return results.map((row) => ({
    id: row.id,
    subject: row.subject ?? "(No subject)",
    sender: row.sender,
    date: row.date.toISOString(),
    snippet: row.snippet ?? "",
    score: Number(row.score),
    tags: [],
  }));
}
