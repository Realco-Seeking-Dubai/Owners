/**
 * Client Matcher — Fuzzy match deal participants (clients) to network contacts
 * 
 * Handles name variations, case differences, and filters out false positives
 * (area names, project names, property types that appear as "clients")
 */

// Levenshtein distance for fuzzy string matching
function levenshtein(a: string, b: string): number {
  const la = a.length, lb = b.length;
  const dp = Array.from({ length: la + 1 }, () => Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[la][lb];
}

// Common area/project/property keywords that indicate false positive clients
const FALSE_POSITIVE_PATTERNS = [
  // Areas
  /murooj/i, /furjan/i, /tilal/i, /quortaj/i, /park views/i, /south gardens/i,
  /hillside/i, /portofino/i, /athlon/i, /nakheel/i,
  // Property types
  /\d+bed/i, /type [a-z]/i, /villa/i, /town ?house/i, /apartment/i, /th\b/i,
  /floor/i, /bldg/i, /building/i,
  // Generic terms
  /release/i, /sales/i, /rough numbers/i, /reference/i,
];

export function isFalsePositiveClient(name: string): boolean {
  if (!name || name.length < 2) return true;
  const norm = name.toLowerCase().trim();
  
  // Check against false positive patterns
  for (const pattern of FALSE_POSITIVE_PATTERNS) {
    if (pattern.test(norm)) return true;
  }
  
  // Check if it's mostly numbers or special chars
  const alphaChars = norm.replace(/[^a-z]/g, '').length;
  if (alphaChars < 3) return true;
  
  return false;
}

export function normalizeClientName(name: string): string {
  return name.toLowerCase().trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ClientMatch {
  dealClientName: string;
  contactId: number;
  contactName: string;
  confidence: number;
  reason: string;
}

/**
 * Match a deal client name against a list of network contacts
 * Returns best match if confidence >= 70%, otherwise null
 */
export function matchClientToContact(
  clientName: string,
  contacts: Array<{ id: number; fullName: string }>
): ClientMatch | null {
  if (isFalsePositiveClient(clientName)) return null;
  
  const normClient = normalizeClientName(clientName);
  if (normClient.length < 2) return null;
  
  let bestMatch: ClientMatch | null = null;
  
  for (const contact of contacts) {
    if (!contact.fullName) continue;
    
    const normContact = normalizeClientName(contact.fullName);
    if (normContact.length < 2) continue;
    
    // Exact match
    if (normClient === normContact) {
      return {
        dealClientName: clientName,
        contactId: contact.id,
        contactName: contact.fullName,
        confidence: 100,
        reason: "Exact match",
      };
    }
    
    // First name match (client is substring of contact)
    if (normContact.startsWith(normClient + ' ') && normClient.length >= 3) {
      const match: ClientMatch = {
        dealClientName: clientName,
        contactId: contact.id,
        contactName: contact.fullName,
        confidence: 90,
        reason: `"${clientName}" is first name of "${contact.fullName}"`,
      };
      if (!bestMatch || match.confidence > bestMatch.confidence) {
        bestMatch = match;
      }
      continue;
    }
    
    // Contact is substring of client (contact first name matches)
    if (normClient.startsWith(normContact + ' ') && normContact.length >= 3) {
      const match: ClientMatch = {
        dealClientName: clientName,
        contactId: contact.id,
        contactName: contact.fullName,
        confidence: 85,
        reason: `"${contact.fullName}" is first name of "${clientName}"`,
      };
      if (!bestMatch || match.confidence > bestMatch.confidence) {
        bestMatch = match;
      }
      continue;
    }
    
    // Levenshtein distance (typos, minor variations)
    if (normClient.length >= 4 && normContact.length >= 4) {
      const dist = levenshtein(normClient, normContact);
      const maxLen = Math.max(normClient.length, normContact.length);
      const similarity = 1 - (dist / maxLen);
      
      if (similarity >= 0.85) {
        const confidence = Math.round(similarity * 100);
        const match: ClientMatch = {
          dealClientName: clientName,
          contactId: contact.id,
          contactName: contact.fullName,
          confidence,
          reason: `Similar names (${confidence}% match)`,
        };
        if (!bestMatch || match.confidence > bestMatch.confidence) {
          bestMatch = match;
        }
      }
    }
  }
  
  // Only return if confidence >= 70%
  return bestMatch && bestMatch.confidence >= 70 ? bestMatch : null;
}

/**
 * Batch match all deal clients against network contacts
 * Returns array of matches sorted by confidence
 */
export function matchAllClientsToContacts(
  dealClients: Array<{ name: string; dealCount: number }>,
  contacts: Array<{ id: number; fullName: string }>
): ClientMatch[] {
  const matches: ClientMatch[] = [];
  
  for (const client of dealClients) {
    const match = matchClientToContact(client.name, contacts);
    if (match) {
      matches.push(match);
    }
  }
  
  // Sort by confidence descending
  return matches.sort((a, b) => b.confidence - a.confidence);
}
