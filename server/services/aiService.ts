import { GoogleGenAI } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

function getAI(): GoogleGenAI | null {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== "MY_GEMINI_API_KEY" && key.trim() !== "") {
      aiInstance = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
  }
  return aiInstance;
}

export async function generateSmartInsights(statsData: any): Promise<string> {
  const ai = getAI();
  if (!ai) {
    return generateFallbackInsights(statsData);
  }

  try {
    const prompt = `
You are a professional enterprise operations analyst and strategic asset consultant.
Analyze the following asset portfolio metrics and current operational stats:
${JSON.stringify(statsData, null, 2)}

Provide exactly 3 highly actionable, expert operational recommendations and strategic insights for management.
Focus areas:
- Optimizing asset utilization and lifecycle management.
- Recommendations on reducing maintenance downtime and priorities.
- Mitigating compliance audit discrepancies or security logs warnings.

Keep each recommendation concise, professional, direct, and under 50 words (total under 150 words).
Return the result strictly as a bulleted list starting with "-" for each point. Do not include markdown preamble, greeting, or summary. Just the 3 raw bullet points.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    return response.text || generateFallbackInsights(statsData);
  } catch (err) {
    console.error("Gemini API error, falling back to rule-based insights:", err);
    return generateFallbackInsights(statsData);
  }
}

function generateFallbackInsights(stats: any): string {
  const kpis = stats.kpis || {};
  const activeBookings = kpis.activeBookings || 0;
  const underMaint = kpis.underMaint || 0;
  const pendingTransfers = kpis.pendingTransfers || 0;
  const totalAssets = kpis.totalAssets || 0;

  const points: string[] = [];

  // Insight 1: Maintenance performance
  if (underMaint > 0) {
    points.push(`- **Optimize Maintenance Schedules**: There are currently ${underMaint} assets under active maintenance. Prioritize high-priority tickets to ensure minimal operational downtime and prevent equipment lifecycle degradation.`);
  } else {
    points.push(`- **Proactive Maintenance Planning**: No active assets are currently in downtime. Implement regular preventive maintenance checklist sweeps to maintain this optimal state and prolong hardware lifespan.`);
  }

  // Insight 2: Allocation rate
  const deploymentRate = totalAssets > 0 ? Math.round((kpis.allocated / totalAssets) * 100) : 0;
  if (deploymentRate > 75) {
    points.push(`- **Asset Pool Preservation**: Deployment rate is extremely high at ${deploymentRate}%. Consider expanding the asset inventory pool for critical hardware categories to prevent fulfillment bottlenecks.`);
  } else {
    points.push(`- **Redundant Asset Reallocation**: Allocation rate is at ${deploymentRate}%. Identify low-utilization devices in inactive departments and reallocate them to high-growth teams to optimize budget expenditure.`);
  }

  // Insight 3: Operations & Compliance
  if (pendingTransfers > 0) {
    points.push(`- **Accelerate Transfer Approvals**: There are ${pendingTransfers} pending department transfer requests awaiting review. Streamline compliance sign-offs to prevent project delays.`);
  } else {
    points.push(`- **Verify Compliance Readiness**: All departmental asset allocations are fully updated. Schedule the next compliance audit cycle to maintain absolute data alignment with physical inventories.`);
  }

  return points.join("\n");
}
