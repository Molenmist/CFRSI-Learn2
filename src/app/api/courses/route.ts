import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export async function GET(){
  try { const courses=await prisma.course.findMany({where:{published:true},include:{modules:{orderBy:{position:"asc"},include:{lessons:{orderBy:{position:"asc"}}}}},orderBy:{createdAt:"desc"}});return NextResponse.json({data:courses}); }
  catch { return NextResponse.json({error:"Database is not configured. Follow the README database setup steps."},{status:503}); }
}
