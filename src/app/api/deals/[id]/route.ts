import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { deals } from "@/db/schema";
import { eq } from "drizzle-orm";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/deals/[id] - Get a single deal
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const dealId = parseInt(id);

    const [deal] = await db.select().from(deals).where(eq(deals.id, dealId));

    if (!deal) {
      return NextResponse.json(
        { success: false, error: "Deal not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: deal,
    });
  } catch (error) {
    console.error("Error fetching deal:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch deal" },
      { status: 500 }
    );
  }
}

// PUT /api/deals/[id] - Update a deal
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const dealId = parseInt(id);
    const body = await request.json();

    const [updatedDeal] = await db
      .update(deals)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(deals.id, dealId))
      .returning();

    if (!updatedDeal) {
      return NextResponse.json(
        { success: false, error: "Deal not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedDeal,
    });
  } catch (error) {
    console.error("Error updating deal:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update deal" },
      { status: 500 }
    );
  }
}

// DELETE /api/deals/[id] - Delete a deal
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const dealId = parseInt(id);

    const [deletedDeal] = await db
      .delete(deals)
      .where(eq(deals.id, dealId))
      .returning();

    if (!deletedDeal) {
      return NextResponse.json(
        { success: false, error: "Deal not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Deal deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting deal:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete deal" },
      { status: 500 }
    );
  }
}
