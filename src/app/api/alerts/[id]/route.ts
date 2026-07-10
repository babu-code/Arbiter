import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { alertConfigs } from "@/db/schema";
import { eq } from "drizzle-orm";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/alerts/[id] - Get alert configuration
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const configId = parseInt(id);

    const [config] = await db
      .select()
      .from(alertConfigs)
      .where(eq(alertConfigs.id, configId));

    if (!config) {
      return NextResponse.json(
        { success: false, error: "Alert configuration not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: config,
    });
  } catch (error) {
    console.error("Error fetching alert config:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch alert configuration" },
      { status: 500 }
    );
  }
}

// PUT /api/alerts/[id] - Update alert configuration
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const configId = parseInt(id);
    const body = await request.json();

    const [updatedConfig] = await db
      .update(alertConfigs)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(alertConfigs.id, configId))
      .returning();

    if (!updatedConfig) {
      return NextResponse.json(
        { success: false, error: "Alert configuration not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedConfig,
    });
  } catch (error) {
    console.error("Error updating alert config:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update alert configuration" },
      { status: 500 }
    );
  }
}

// DELETE /api/alerts/[id] - Delete alert configuration
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const configId = parseInt(id);

    const [deletedConfig] = await db
      .delete(alertConfigs)
      .where(eq(alertConfigs.id, configId))
      .returning();

    if (!deletedConfig) {
      return NextResponse.json(
        { success: false, error: "Alert configuration not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Alert configuration deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting alert config:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete alert configuration" },
      { status: 500 }
    );
  }
}
