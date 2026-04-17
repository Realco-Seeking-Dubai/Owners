import { ENV } from "./_core/env";
import { getContacts, getDuplicateGroups, getLocalStats } from "./db";
import { getContactsFromDatabricks, getTimelineActivity } from "./databricks";
import { getDealsStats, getDealsList, getAgentsList, getClientsList } from "./dealsParser";

const GEMINI_MODEL = "gemini-2.5-flash";

async function callGemini(messages: { role: string; parts: { text: string }[] }[]) {
  const apiKey = ENV.geminiApiKey;
  if (!apiKey) throw new Error("Gemini API key not configured");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: messages,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 2048,
      },
    }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Gemini API error ${resp.status}: ${text}`);
  }

  const data = await resp.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "No response generated.";
}

export async function chatWithBot(userMessage: string, conversationHistory: { role: string; content: string }[] = []) {
  let stats: any = null;
  try {
    stats = await getLocalStats();
  } catch {}

  const systemContext = `You are the Realco Intelligence Hub AI Assistant. You help users manage their real estate CRM data.

Current System Status:
- Local contacts: ${stats?.totalContacts || "unknown"}
- Board items synced: ${stats?.totalBoardItems || "unknown"}
- Duplicate groups found: ${stats?.duplicateGroups || "unknown"}
- Databricks has ~220,000 contacts, ~402,000 timeline events, 1.6M DLD transactions
- 130+ owners/sellers/buyers tables per community
- 301 DLD areas in lookup table

You can help with:
1. Searching contacts by name, phone, email, or area
2. Finding duplicate records and suggesting merges
3. Explaining data from Monday.com boards (SEEKING DUBAI, NETWORK MANAGER, LEAD TANK, MASTER CONTACTS, etc.)
4. Analyzing contact distribution by source board, role (Buyer/Seller), or area
5. Providing insights about the owners database per community (Palm Jumeirah, JVC, etc.)
6. Answering questions about DLD transactions, property types, and market data
7. Explaining zone hierarchy (CORE, Waterfront, MBR City, Suburbs, Dubai South)
8. Searching deals from Rooks Accounts & Conveyances board
9. Looking up agent/user performance (total deals, sales volume, earnings)
10. Finding clients and their transaction history
11. Categorizing contacts as Client (if they have transacted deals) vs regular contacts

When the user asks to search for a contact, respond with a structured search suggestion.
When the user asks about duplicates, explain the dedup logic (phone last 9 digits, email normalization).
Be concise and professional. Use real estate terminology appropriate for Dubai market.`;

  // Check if user is asking to search
  const searchMatch = userMessage.match(/(?:search|find|look up|lookup)\s+(?:for\s+)?(.+)/i);
  let searchContext = "";

  if (searchMatch) {
    const query = searchMatch[1].trim();
    try {
      const localResults = await getContacts({ search: query, limit: 5 });
      if (localResults.contacts.length > 0) {
        searchContext = `\n\nLocal search results for "${query}":\n`;
        for (const c of localResults.contacts) {
          searchContext += `- ${c.fullName} | Phone: ${c.phoneNormalized || "N/A"} | Email: ${c.emailNormalized || "N/A"} | Source: ${c.sourceBoard} | Area: ${c.area || "N/A"} | Status: ${c.buyerStatus || "N/A"}\n`;
        }
      }

      // Also search Databricks
      try {
        const dbResults = await getContactsFromDatabricks({ search: query, limit: 5 });
        if (dbResults.data.rows.length > 0) {
          searchContext += `\nDatabricks results for "${query}":\n`;
          for (const row of dbResults.data.rows) {
            searchContext += `- ${row[1]} | Phone: ${row[2] || "N/A"} | Email: ${row[3] || "N/A"} | Roles: ${row[4] || "N/A"} | Sources: ${row[8] || "N/A"}\n`;
          }
        }
      } catch {}
    } catch {}
  }

  // Check if user is asking about deals or agents
  const dealsMatch = userMessage.match(/(?:deal|transaction|rooks|commission|earning)/i);
  const agentMatch = userMessage.match(/(?:agent|user|team|performance|who|staff)/i);
  const clientMatch = userMessage.match(/(?:client|buyer|seller|customer)/i);

  if (dealsMatch || agentMatch || clientMatch) {
    try {
      const dealsStats = await getDealsStats();
      if (dealsStats) {
        searchContext += `\n\nDeals Overview:\n- Total Deals: ${dealsStats.totalDeals}\n- Closed Deals: ${dealsStats.closedDeals}\n- Total Sales Volume: AED ${Number(dealsStats.totalSalesVolume).toLocaleString()}\n- Total Commission: AED ${Number(dealsStats.totalCommission).toLocaleString()}\n- Avg Deal Size: AED ${Number(dealsStats.avgDealSize).toLocaleString()}\n`;
      }
    } catch {}

    if (agentMatch) {
      try {
        const agents = await getAgentsList({ includeCompany: false });
        if (agents.length > 0) {
          searchContext += `\nTop Agents by Earnings:\n`;
          for (const a of agents.slice(0, 10)) {
            searchContext += `- ${a.name}: ${a.totalDeals} deals, AED ${Number(a.totalEarnings).toLocaleString()} earnings, AED ${Number(a.totalSalesVolume).toLocaleString()} volume\n`;
          }
        }
      } catch {}
    }

    if (clientMatch) {
      const searchTerm = userMessage.replace(/(?:client|buyer|seller|customer|find|search|show|list)/gi, "").trim();
      try {
        const clientResults = await getClientsList({ search: searchTerm || undefined, limit: 10 });
        if (clientResults.clients.length > 0) {
          searchContext += `\nClients Found:\n`;
          for (const c of clientResults.clients) {
            searchContext += `- ${c.participantName}: ${c.dealCount} deals, AED ${Number(c.totalVolume).toLocaleString()} volume, Properties: ${c.properties || "N/A"}\n`;
          }
        }
      } catch {}
    }

    if (dealsMatch && searchMatch) {
      try {
        const dealResults = await getDealsList({ search: searchMatch[1].trim(), limit: 5 });
        if (dealResults.deals.length > 0) {
          searchContext += `\nDeals matching "${searchMatch[1].trim()}":\n`;
          for (const d of dealResults.deals) {
            searchContext += `- ${d.dealName} | Status: ${d.dealStatus || "N/A"} | Price: AED ${Number(d.sellingPrice || 0).toLocaleString()} | Commission: AED ${Number(d.totalCommission || 0).toLocaleString()} | ${d.transactionMonth || ""} ${d.transactionYear || ""}\n`;
          }
        }
      } catch {}
    }
  }

  // Check if user is asking about duplicates
  if (userMessage.toLowerCase().includes("duplicate") || userMessage.toLowerCase().includes("merge")) {
    try {
      const dups = await getDuplicateGroups(5);
      if (dups.length > 0) {
        searchContext += `\n\nTop duplicate groups:\n`;
        for (const d of dups) {
          searchContext += `- Group ${d.duplicateGroupId}: ${d.cnt} records - ${d.names}\n`;
        }
      }
    } catch {}
  }

  const messages = [
    { role: "user", parts: [{ text: systemContext }] },
    { role: "model", parts: [{ text: "I understand. I'm the Realco Intelligence Hub AI Assistant, ready to help you manage your real estate CRM data. How can I assist you?" }] },
  ];

  for (const msg of conversationHistory.slice(-10)) {
    messages.push({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    });
  }

  messages.push({
    role: "user",
    parts: [{ text: userMessage + searchContext }],
  });

  const response = await callGemini(messages);
  return response;
}
