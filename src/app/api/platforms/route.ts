import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { platforms } from "@/db/schema";
import { desc } from "drizzle-orm";

// GET /api/platforms - List all platforms
export async function GET() {
  try {
    const allPlatforms = await db.select().from(platforms).orderBy(desc(platforms.createdAt));

    return NextResponse.json({
      success: true,
      data: allPlatforms,
      count: allPlatforms.length,
    });
  } catch (error) {
    console.error("Error fetching platforms:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch platforms" },
      { status: 500 }
    );
  }
}

// POST /api/platforms - Create a new platform
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { name, url } = body;

    if (!name) {
      return NextResponse.json(
        { success: false, error: "Platform name is required" },
        { status: 400 }
      );
    }

    const [newPlatform] = await db
      .insert(platforms)
      .values({
        name,
        url,
        isActive: true,
      })
      .returning();

    return NextResponse.json({
      success: true,
      data: newPlatform,
    });
  } catch (error) {
    console.error("Error creating platform:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create platform" },
      { status: 500 }
    );
  }
}
