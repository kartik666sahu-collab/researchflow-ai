import { searchWeb } from "../lib/search.js";

// Identify the source category using its domain.
function classifySource(url) {
  const hostname = new URL(url).hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const officialDomains = [
    "who.int",
    "fda.gov",
    "nih.gov",
    "cdc.gov",
    "europa.eu",
    "gov.in",
    "gov.uk",
  ];

  const academicDomains = [
    "nature.com",
    "pubmed.ncbi.nlm.nih.gov",
    "arxiv.org",
    "medrxiv.org",
    "biorxiv.org",
    "sciencedirect.com",
    "ieeexplore.ieee.org",
    "dl.acm.org",
  ];

  const matchesDomain = (domain) =>
    hostname === domain || hostname.endsWith(`.${domain}`);

  if (
    officialDomains.some(matchesDomain) ||
    hostname.endsWith(".gov")
  ) {
    return {
      sourceType: "official",
      sourcePriority: 3,
    };
  }

  if (
    academicDomains.some(matchesDomain) ||
    hostname.endsWith(".edu") ||
    hostname.endsWith(".ac.uk") ||
    hostname.endsWith(".ac.in")
  ) {
    return {
      sourceType: "academic",
      sourcePriority: 2,
    };
  }

  return {
    sourceType: "general",
    sourcePriority: 1,
  };
}

export async function researcherAgent({
  plan,
  searchFn = searchWeb,
  signal,
}) {
  if (
    !plan ||
    !Array.isArray(plan.researchQuestions) ||
    plan.researchQuestions.length === 0
  ) {
    throw new Error("A valid research plan is required.");
  }

  const questions = plan.researchQuestions.slice(0, 5);

  const settledResults = await Promise.allSettled(
    questions.map((question) =>
      searchFn(question, { signal })
    )
  );

  if (signal?.aborted) {
    throw signal.reason || new Error("Research was cancelled.");
  }

  const searchResults = [];
  const failedQuestions = [];

  settledResults.forEach((result, index) => {
    const question = questions[index];

    if (result.status === "fulfilled") {
      searchResults.push({
        question,
        sources: result.value.map((source) => ({
          ...source,
          ...classifySource(source.url),
        })),
      });
    } else {
      failedQuestions.push({
        question,
        error: result.reason?.message || "Unknown search error",
      });
    }
  });

  if (searchResults.length === 0) {
    throw new Error("All research searches failed.");
  }

  console.log(
    `[Researcher] ${searchResults.length}/${questions.length} searches succeeded.`
  );

  if (failedQuestions.length > 0) {
    console.warn(
      `[Researcher] ${failedQuestions.length} searches failed.`
    );
  }

  const uniqueSources = new Map();

  for (const group of searchResults) {
    for (const source of group.sources) {
      const normalizedUrl = new URL(source.url);
      normalizedUrl.hash = "";

      const key = normalizedUrl.toString().replace(/\/$/, "");

      if (!uniqueSources.has(key)) {
        uniqueSources.set(key, {
          ...source,
          relatedQuestions: [group.question],
        });
      } else {
        const existing = uniqueSources.get(key);

        if (!existing.relatedQuestions.includes(group.question)) {
          existing.relatedQuestions.push(group.question);
        }

        // Keep the strongest relevance score for duplicate URLs.
        existing.score = Math.max(existing.score, source.score);
      }
    }
  }

  const sources = Array.from(uniqueSources.values()).sort(
    (a, b) =>
      b.sourcePriority - a.sourcePriority ||
      b.score - a.score
  );

  return {
    totalQuestions: questions.length,
    successfulQuestions: searchResults.length,
    failedQuestions,
    totalSources: sources.length,
    research: searchResults,
    sources,
  };
}
