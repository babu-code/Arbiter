import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { alertConfigs, sentAlerts } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

// GET /api/alerts - Get alert configurations
export async function GET(request: NextRequest) {
  try {
    const configs = await db.select().from(alertConfigs).orderBy(desc(alertConfigs.createdAt));

    return NextResponse.json({
      success: true,
      data: configs,
      count: configs.length,
    });
  } catch (error) {
    console.error("Error fetching alert configs:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch alert configurations" },
      { status: 500 }
    );
  }
}

// POST /api/alerts - Create alert configuration
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      emailEnabled,
      emailAddress,
      webhookEnabled,
      webhookUrl,
      smsEnabled,
      phoneNumber,
      minProfitPercent,
      minProfitAmount,
      categories,
    } = body;

    const [newConfig] = await db
      .insert(alertConfigs)
      .values({
        emailEnabled: emailEnabled || false,
        emailAddress,
        webhookEnabled: webhookEnabled || false,
        webhookUrl,
        smsEnabled: smsEnabled || false,
        phoneNumber,
        minProfitPercent: (minProfitPercent || "30").toString(),
        minProfitAmount: (minProfitAmount || "10").toString(),
        categories: categories ? JSON.stringify(categories) : null,
        isActive: true,
      })
      .returning();

    return NextResponse.json({
      success: true,
      data: newConfig,
    });
  } catch (error) {
    console.error("Error creating alert config:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create alert configuration" },
      { status: 500 }
    );
  }
}
