import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { feeStructures } from "@/db/schema";
import { desc } from "drizzle-orm";

// GET /api/fees - List all fee structures
export async function GET() {
  try {
    const allFees = await db.select().from(feeStructures).orderBy(desc(feeStructures.id));

    return NextResponse.json({
      success: true,
      data: allFees,
      count: allFees.length,
    });
  } catch (error) {
    console.error("Error fetching fee structures:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch fee structures" },
      { status: 500 }
    );
  }
}

// POST /api/fees - Create a new fee structure
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      platformName,
      category,
      finalValueFeePercent,
      insertionFee,
      paymentProcessingPercent,
      paymentProcessingFixed,
      shippingPercent,
    } = body;

    if (!platformName || !finalValueFeePercent) {
      return NextResponse.json(
        { success: false, error: "Platform name and final value fee are required" },
        { status: 400 }
      );
    }

    const [newFee] = await db
      .insert(feeStructures)
      .values({
        platformName,
        category,
        finalValueFeePercent: finalValueFeePercent.toString(),
        insertionFee: (insertionFee || "0").toString(),
        paymentProcessingPercent: (paymentProcessingPercent || "2.9").toString(),
        paymentProcessingFixed: (paymentProcessingFixed || "0.30").toString(),
        shippingPercent: (shippingPercent || "0").toString(),
        isActive: true,
      })
      .returning();

    return NextResponse.json({
      success: true,
      data: newFee,
    });
  } catch (error) {
    console.error("Error creating fee structure:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create fee structure" },
      { status: 500 }
    );
  }
}
