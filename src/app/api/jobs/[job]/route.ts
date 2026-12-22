import { NextResponse } from "next/server";
import { JOBS } from "@/jobs";
import { authorizeJobRequest } from "@/lib/job-auth";

export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: Promise<{ job: string }> }) {
  const { job } = await ctx.params;
  const body = await req.text();
  const auth = await authorizeJobRequest(req, body);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const runner = Object.hasOwn(JOBS, job) ? JOBS[job] : undefined;
  if (!runner) return NextResponse.json({ error: "unknown job" }, { status: 404 });

  // forceOpen ใช้ได้เฉพาะตอนเรียกเองด้วย JOB_SECRET
  const forceOpen = auth === "secret" && new URL(req.url).searchParams.get("forceOpen") === "1";
  try {
    return NextResponse.json(await runner({ forceOpen }));
  } catch (e) {
    console.error(`[job:${job}]`, e);
    return NextResponse.json({ error: "job failed" }, { status: 500 }); // QStash จะ retry ให้
  }
}