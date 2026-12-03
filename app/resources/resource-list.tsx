"use client";

import { useEffect, useState } from "react";
import ResourceCard from "./resource-card";
import type { Resource, TopicSummary } from "../lib/types";

export default function ResourceList() {
  const [resources, setResources] = useState<Resource[] | null>(null);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [resourcesRes, topicsRes] = await Promise.all([
          fetch("/api/resources"),
          fetch("/api/topics"),
        ]);
        if (!resourcesRes.ok || !topicsRes.ok) {
          throw new Error("Request failed");
        }
        setResources((await resourcesRes.json()) as Resource[]);
        setTopics((await topicsRes.json()) as TopicSummary[]);
      } catch {
        setError("Could not load resources. Please try again later.");
      }
    }
    load();
  }, []);

  if (error) {
    return (
      <p
        role="alert"
        className="mt-10 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400"
      >
        {error}
      </p>
    );
  }

  if (resources === null) {
    return <p className="mt-10 text-zinc-600 dark:text-zinc-400">Loading resources...</p>;
  }

  if (resources.length === 0) {
    return (
      <p className="mt-10 text-zinc-600 dark:text-zinc-400">
        No resources yet. Check back soon!
      </p>
    );
  }

  const visible =
    selectedTopic === "all"
      ? resources
      : resources.filter((resource) => resource.topic === selectedTopic);

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedTopic("all")}
          className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
            selectedTopic === "all"
              ? "bg-foreground text-background"
              : "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          }`}
        >
          All topics
        </button>
        {topics.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => setSelectedTopic(topic.name)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              selectedTopic === topic.name
                ? "bg-foreground text-background"
                : "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
            }`}
          >
            {topic.name} ({topic.resourceCount})
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {visible.map((resource) => (
          <ResourceCard key={resource.id} resource={resource} />
        ))}
      </div>
    </>
  );
}
