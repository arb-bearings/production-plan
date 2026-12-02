import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Record from '@/models/Record';
import ProductionPlan from '@/models/ProductionPlan';
import PlanItem from '@/models/PlanItem';
import { importRecords } from '@/lib/record-import';

export async function GET(request) {
  try {
    await dbConnect();
    
    const count = await Record.countDocuments();
    if (count === 0) {
      return NextResponse.json({ success: true, count: 0, records: [] });
    }

    const records = await Record.find({}, { _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
      .lean()
      .exec();

    // Fast in-memory sort by year desc, month asc
    records.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return String(a.month || '').localeCompare(String(b.month || ''));
    });

    return NextResponse.json({ success: true, count: records.length, records });
  } catch (error) {
    console.error("GET records error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await dbConnect();
    const body = await request.json();
    const result = await importRecords(Record, body.rows, body.mode || (body.action === 'skip' ? 'append' : 'overwrite'));
    return NextResponse.json({ success: true, ...result });

  } catch (error) {
    console.error("POST records error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: error.status || 500 });
  }
}

export async function DELETE(request) {
  try {
    await dbConnect();
    const recResult = await Record.deleteMany({});
    const planResult = await ProductionPlan.deleteMany({});
    const itemResult = await PlanItem.deleteMany({});
    console.log(`Deleted ${recResult.deletedCount} records, ${planResult.deletedCount} plans, ${itemResult.deletedCount} plan items from database.`);
    return NextResponse.json({
      success: true,
      message: "All historical records, production plans, and plan allocations deleted successfully from database",
      deletedCount: recResult.deletedCount,
      deletedPlansCount: planResult.deletedCount,
      deletedPlanItemsCount: itemResult.deletedCount
    });
  } catch (error) {
    console.error("DELETE records error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
