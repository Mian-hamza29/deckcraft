"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Editor from "@/components/Editor";

function Inner() {
  const id = useSearchParams().get("id");
  if (!id) return <div style={{ padding: 40 }}>No presentation selected.</div>;
  return <Editor id={id} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }}>Loading…</div>}>
      <Inner />
    </Suspense>
  );
}
