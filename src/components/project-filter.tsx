"use client";

import { useRouter } from "next/navigation";
import { SearchableSelect } from "@/components/searchable-select";

export function ProjectFilter({
  projects,
  current,
  basePath,
}: {
  projects: string[];
  current?: string;
  basePath: string;
}) {
  const router = useRouter();

  const options = [
    { value: "all", label: "All Projects" },
    ...projects.map((p) => ({ value: p, label: p })),
  ];

  return (
    <SearchableSelect
      options={options}
      value={current || "all"}
      onChange={(value) => {
        if (value === "all") {
          router.push(basePath);
        } else {
          router.push(`${basePath}?project=${value}`);
        }
      }}
      placeholder="Filter by project"
      className="w-48"
    />
  );
}
