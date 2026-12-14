"use client";

import { useEffect } from "react";

import { purgeExpiredVideos } from "@/lib/practice/local-video";

export function LocalVideoCleanup() {
  useEffect(() => {
    void purgeExpiredVideos();
  }, []);
  return null;
}
