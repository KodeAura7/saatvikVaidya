"use client";

import { useEffect } from "react";
import { useToast } from "@/components/ui/toast";

/** Shows `message` as a success toast once when it first appears. */
export function NoticeToast({ message }: { message: string }) {
  const toast = useToast();
  useEffect(() => {
    toast({ title: message, tone: "success" });
    // Only when the message changes: filtering the list must not repeat it.
  }, [message, toast]);
  return null;
}
