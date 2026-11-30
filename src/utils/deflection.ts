import { DoubtItem } from '../types/acs';

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'do',
  'does',
  'for',
  'from',
  'how',
  'i',
  'if',
  'in',
  'into',
  'is',
  'it',
  'my',
  'of',
  'on',
  'or',
  'our',
  'should',
  'so',
  'that',
  'the',
  'this',
  'to',
  'vs',
  'we',
  'what',
  'when',
  'where',
  'which',
  'why',
  'will',
  'with',
]);

export interface DeflectionMatch {
  doubt: DoubtItem;
  score: number;
  matchedTerms: string[];
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function tokenMatches(queryToken: string, corpusTokens: string[], rawCorpus: string): boolean {
  if (corpusTokens.includes(queryToken)) return true;
  if (queryToken.length >= 4 && rawCorpus.includes(queryToken)) return true;
  return corpusTokens.some(
    (ct) =>
      (ct.length >= 4 && queryToken.startsWith(ct)) ||
      (queryToken.length >= 4 && ct.startsWith(queryToken))
  );
}

/**
 * Scores existing FAQs and public doubts against what a student is typing
 * so repetitive questions are deflected before creating a ticket.
 */
export function findDeflectionMatches(
  query: string,
  doubts: DoubtItem[],
  selectedCourseId?: string
): DeflectionMatch[] {
  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length === 0) return [];

  const results: DeflectionMatch[] = [];

  for (const doubt of doubts) {
    // Prioritize answered FAQs and open doubts (skip resolved items without an answer)
    const hasAnswer = Boolean(doubt.answer && doubt.answer.trim().length > 0);
    if (!doubt.isPinnedFaq && !hasAnswer && doubt.status === 'resolved') continue;

    const titleText = doubt.title.toLowerCase();
    const topicText = doubt.lectureTopic.toLowerCase();
    const descText = doubt.description.toLowerCase();
    const answerText = (doubt.answer ?? '').toLowerCase();

    const titleTokens = tokenize(doubt.title);
    const topicTokens = tokenize(doubt.lectureTopic);
    const descTokens = tokenize(doubt.description);
    const answerTokens = tokenize(doubt.answer ?? '');

    let score = 0;
    const matchedTerms: string[] = [];

    for (const qt of queryTokens) {
      let termScore = 0;
      if (tokenMatches(qt, titleTokens, titleText)) termScore += 3.2;
      if (tokenMatches(qt, topicTokens, topicText)) termScore += 2.4;
      if (tokenMatches(qt, answerTokens, answerText)) termScore += 1.5;
      if (tokenMatches(qt, descTokens, descText)) termScore += 1.0;

      if (termScore > 0) {
        score += termScore;
        matchedTerms.push(qt);
      }
    }

    if (matchedTerms.length === 0) continue;

    // Bonus for course match and verified FAQ answers
    if (selectedCourseId && doubt.courseId === selectedCourseId) {
      score += 1.4;
    }
    if (doubt.isPinnedFaq || hasAnswer) {
      score += 1.6;
    }

    if (score >= 2.2) {
      results.push({ doubt, score, matchedTerms });
    }
  }

  return results
    .sort((a, b) => {
      // Answered FAQs rise slightly ahead on close scores
      const aHasAns = Boolean(a.doubt.answer);
      const bHasAns = Boolean(b.doubt.answer);
      if (Math.abs(b.score - a.score) < 0.8 && aHasAns !== bHasAns) {
        return bHasAns ? 1 : -1;
      }
      return b.score - a.score;
    })
    .slice(0, 3);
}
