import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ScholarArticle {
  id: string;
  title: string;
  authors: string;
  journal: string;
  year: string;
  abstract: string;
  url: string;
  doi?: string;
  pmid?: string;
  relevanceScore?: number;
  relevanceSummary?: string;
  citationText?: string;
  source: "pubmed" | "scholar";
}

export interface ScholarSearchResult {
  articles: ScholarArticle[];
  searchQuery: string;
  totalFound: number;
}

async function searchPubMed(query: string, maxResults: number = 10): Promise<ScholarArticle[]> {
  try {
    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&retmax=${maxResults}&sort=relevance&retmode=json`;

    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return [];

    const searchData = await searchRes.json() as any;
    const ids: string[] = searchData?.esearchresult?.idlist || [];
    if (ids.length === 0) return [];

    const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${ids.join(",")}&rettype=xml&retmode=xml`;
    const fetchRes = await fetch(fetchUrl);
    if (!fetchRes.ok) return [];

    const xmlText = await fetchRes.text();
    return parsePubMedXml(xmlText);
  } catch (error) {
    console.error("[ScholarSearch] PubMed search error:", error);
    return [];
  }
}

function parsePubMedXml(xml: string): ScholarArticle[] {
  const articles: ScholarArticle[] = [];

  const articleBlocks = xml.split("<PubmedArticle>").slice(1);

  for (const block of articleBlocks) {
    try {
      const pmid = extractXmlTag(block, "PMID") || "";
      const title = extractXmlTag(block, "ArticleTitle") || "Untitled";
      const abstractText = extractXmlTag(block, "AbstractText") || "";
      const journal = extractXmlTag(block, "Title") || extractXmlTag(block, "ISOAbbreviation") || "";

      const yearMatch = block.match(/<PubDate[^>]*>[\s\S]*?<Year>(\d{4})<\/Year>/);
      const year = yearMatch ? yearMatch[1] : "";

      const authorNames: string[] = [];
      const authorMatches = block.match(/<Author[^>]*>[\s\S]*?<\/Author>/g) || [];
      for (const auth of authorMatches.slice(0, 5)) {
        const lastName = extractXmlTag(auth, "LastName") || "";
        const initials = extractXmlTag(auth, "Initials") || "";
        if (lastName) authorNames.push(`${lastName} ${initials}`.trim());
      }
      if (authorMatches.length > 5) authorNames.push("et al.");
      const authors = authorNames.join(", ");

      let doi = "";
      const doiMatch = block.match(/<ArticleId IdType="doi">([^<]+)<\/ArticleId>/);
      if (doiMatch) doi = doiMatch[1];

      articles.push({
        id: `pubmed_${pmid}`,
        title: cleanXmlText(title),
        authors,
        journal: cleanXmlText(journal),
        year,
        abstract: cleanXmlText(abstractText),
        url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        doi,
        pmid,
        source: "pubmed",
      });
    } catch (e) {
      continue;
    }
  }

  return articles;
}

function extractXmlTag(xml: string, tag: string): string | null {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = xml.match(regex);
  return match ? match[1].trim() : null;
}

function cleanXmlText(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function buildSearchQuery(
  diagnosis: string,
  treatment: string,
  bodyPart?: string,
  context?: string
): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a medical literature search specialist. Generate an optimized PubMed search query to find evidence supporting a specific orthopedic treatment for workers' compensation. Return ONLY the search query string, no explanation.

Guidelines:
- Use MeSH terms where appropriate
- Include the body part, condition, and treatment
- Add "workers compensation" OR "occupational" when relevant
- Focus on systematic reviews, RCTs, and meta-analyses when possible
- Keep query focused but comprehensive enough to return results
- Include relevant outcome terms (efficacy, outcomes, recovery)`
        },
        {
          role: "user",
          content: `Diagnosis: ${diagnosis}\nTreatment: ${treatment}${bodyPart ? `\nBody Part: ${bodyPart}` : ""}${context ? `\nAdditional Context: ${context}` : ""}`
        }
      ],
      max_tokens: 200,
      temperature: 0.3,
    });

    return response.choices[0]?.message?.content?.trim() || `${diagnosis} ${treatment} orthopedic`;
  } catch (error) {
    return `${diagnosis} ${treatment} orthopedic`;
  }
}

async function rankArticleRelevance(
  articles: ScholarArticle[],
  diagnosis: string,
  treatment: string
): Promise<ScholarArticle[]> {
  if (articles.length === 0) return [];

  try {
    const articleSummaries = articles.map((a, i) => (
      `[${i}] "${a.title}" (${a.year}) - ${a.abstract.slice(0, 200)}...`
    )).join("\n");

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a medical literature reviewer. Rank the following articles by relevance to supporting medical necessity for a specific treatment. For each article, provide:
1. A relevance score (1-10)
2. A one-sentence summary of why it supports (or doesn't support) the treatment
3. A formatted citation suitable for inclusion in an RFA or clinical note

Return JSON array: [{"index": 0, "score": 8, "summary": "...", "citation": "Author et al. (Year). Title. Journal."}]
Only return the JSON array, no other text.`
        },
        {
          role: "user",
          content: `Diagnosis: ${diagnosis}\nTreatment: ${treatment}\n\nArticles:\n${articleSummaries}`
        }
      ],
      max_tokens: 2000,
      temperature: 0.2,
    });

    const content = response.choices[0]?.message?.content?.trim() || "[]";
    const jsonStr = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const rankings = JSON.parse(jsonStr) as Array<{
      index: number;
      score: number;
      summary: string;
      citation: string;
    }>;

    for (const rank of rankings) {
      if (rank.index >= 0 && rank.index < articles.length) {
        articles[rank.index].relevanceScore = rank.score;
        articles[rank.index].relevanceSummary = rank.summary;
        articles[rank.index].citationText = rank.citation;
      }
    }

    return articles
      .filter(a => a.relevanceScore !== undefined)
      .sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));
  } catch (error) {
    console.error("[ScholarSearch] Ranking error:", error);
    return articles;
  }
}

export async function searchMedicalLiterature(params: {
  diagnosis: string;
  treatment: string;
  bodyPart?: string;
  context?: string;
  maxResults?: number;
}): Promise<ScholarSearchResult> {
  const { diagnosis, treatment, bodyPart, context, maxResults = 8 } = params;

  const searchQuery = await buildSearchQuery(diagnosis, treatment, bodyPart, context);

  const pubmedArticles = await searchPubMed(searchQuery, maxResults);

  let fallbackArticles: ScholarArticle[] = [];
  if (pubmedArticles.length < 3) {
    const simpleQuery = `${diagnosis} ${treatment} orthopedic outcomes`;
    fallbackArticles = await searchPubMed(simpleQuery, maxResults);
  }

  const allArticles = [...pubmedArticles];
  const seenIds = new Set(pubmedArticles.map(a => a.id));
  for (const article of fallbackArticles) {
    if (!seenIds.has(article.id)) {
      allArticles.push(article);
      seenIds.add(article.id);
    }
  }

  const rankedArticles = await rankArticleRelevance(
    allArticles.slice(0, maxResults),
    diagnosis,
    treatment
  );

  return {
    articles: rankedArticles,
    searchQuery,
    totalFound: allArticles.length,
  };
}

export async function generateLiteratureSupportStatement(
  articles: ScholarArticle[],
  diagnosis: string,
  treatment: string
): Promise<string> {
  if (articles.length === 0) {
    return "No supporting literature found for the specified treatment.";
  }

  const topArticles = articles
    .filter(a => (a.relevanceScore || 0) >= 5)
    .slice(0, 5);

  if (topArticles.length === 0) {
    return "No sufficiently relevant literature found to support this treatment request.";
  }

  try {
    const articleText = topArticles.map(a => (
      `- ${a.citationText || `${a.authors} (${a.year}). ${a.title}. ${a.journal}.`}\n  Summary: ${a.relevanceSummary || a.abstract.slice(0, 200)}`
    )).join("\n\n");

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a workers' compensation orthopedic physician writing a medical necessity justification. Write a concise "Literature Support" paragraph that can be inserted into an RFA (Request for Authorization) form or clinical note. 

Requirements:
- Reference the specific studies with proper in-text citations (Author et al., Year)
- Focus on evidence that supports the medical necessity of the treatment
- Reference ACOEM/MTUS guidelines where applicable
- Use clinical, professional language appropriate for insurance review
- Keep it to 1-2 paragraphs
- End with a "References" section listing all cited articles in numbered format`
        },
        {
          role: "user",
          content: `Diagnosis: ${diagnosis}\nProposed Treatment: ${treatment}\n\nSupporting Articles:\n${articleText}`
        }
      ],
      max_tokens: 800,
      temperature: 0.3,
    });

    return response.choices[0]?.message?.content?.trim() || "";
  } catch (error) {
    console.error("[ScholarSearch] Statement generation error:", error);
    const citations = topArticles.map((a, i) => `${i + 1}. ${a.citationText || a.title}`).join("\n");
    return `Supporting literature for ${treatment} in the context of ${diagnosis}:\n\n${citations}`;
  }
}
