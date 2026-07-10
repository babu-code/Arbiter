import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { deals, platforms } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

// GET /api/deals - List all deals
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get("category");
    const limit = parseInt(searchParams.get("limit") || "50");

    let query = db.select().from(deals).orderBy(desc(deals.createdAt)).limit(limit);

    if (category) {
      // Will need to join with platforms or filter differently
      // For now, simple filter
    }

    const allDeals = await query;

    return NextResponse.json({
      success: true,
      data: allDeals,
      count: allDeals.length,
    });
  } catch (error) {
    console.error("Error fetching deals:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch deals" },
      { status: 500 }
    );
  }
}

// POST /api/deals - Create a new deal
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      title,
      description,
      price,
      platformId,
      listingUrl,
      imageUrl,
      location,
      category,
      condition,
      sellerNotes,
    } = body;

    if (!title || !price) {
      return NextResponse.json(
        { success: false, error: "Title and price are required" },
        { status: 400 }
      );
    }

    const [newDeal] = await db
      .insert(deals)
      .values({
        title,
        description,
        price: price.toString(),
        platformId,
        listingUrl,
        imageUrl,
        location,
        category,
        condition,
        sellerNotes,
      })
      .returning();

    return NextResponse.json({
      success: true,
      data: newDeal,
    });
  } catch (error) {
    console.error("Error creating deal:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create deal" },
      { status: 500 }
    );
  }
}
