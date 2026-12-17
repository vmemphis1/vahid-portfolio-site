import { afterEach, describe, expect, it, vi } from 'vitest';
import { localContent, type Project } from '@portfolio/content';
import { getContent, rowToProject, unshippedMedia, type ProjectRow } from '@/lib/content';

// A configured Supabase, so getContent reads from the fetch stubbed in each test. Vitest hoists this above the imports.
vi.mock('@/lib/config', () => ({
  config: { supabaseUrl: 'https://db.example.com', supabaseKey: 'publishable-key' },
  REVALIDATE_SECONDS: 3600,
}));

/** The row Supabase returns for a project, built the same way the seed script writes it. */
function toRow(project: Project): ProjectRow {
  return {
    slug: project.slug,
    title: project.title,
    tagline: project.tagline,
    summary: project.summary,
    category: project.category,
    status: project.status,
    year: project.year,
    repo_owner: project.repo?.owner ?? null,
    repo_name: project.repo?.name ?? null,
    demo_url: project.demoUrl,
    host: project.hosting.host,
    host_rationale: project.hosting.rationale,
    suggested_host: project.hosting.suggested?.host ?? null,
    suggested_rationale: project.hosting.suggested?.rationale ?? null,
    highlights: project.highlights,
    tech: project.tech,
    learning_objectives: project.learningObjectives,
    takeaways: project.takeaways,
    media: project.media,
    featured: project.featured,
    sort_order: project.sortOrder,
    // Supabase does not promise any order for embedded rows, so reverse them to prove the sort.
    project_skills: project.skills.map((s, position) => ({ skill_id: s.skillId, evidence: s.evidence, position })).reverse(),
  };
}

describe('rowToProject', () => {
  it.each(localContent.projects.map((p) => [p.slug, p] as const))('round-trips %s', (_slug, project) => {
    expect(rowToProject(toRow(project))).toEqual(project);
  });

  it('treats a missing repository or suggestion as absent', () => {
    const project = localContent.projects[0]!;
    const row = { ...toRow(project), repo_owner: null, suggested_host: 'aws' as const, suggested_rationale: null };
    const result = rowToProject(row);
    expect(result.repo).toBeNull();
    expect(result.hosting.suggested).toBeUndefined();
  });
});

describe('getContent', () => {
  const skillRows = localContent.skills.map((skill, position) => ({ ...skill, position }));

  /** Answers the two Supabase requests with these project rows and the bundled skills. */
  function serve(projectRows: ProjectRow[]) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(url.includes('/rest/v1/projects') ? projectRows : skillRows)),
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('lists no missing screenshots for the bundled content', () => {
    expect(unshippedMedia(localContent)).toEqual([]);
  });

  it('uses Supabase when its screenshots are all in this build', async () => {
    serve(localContent.projects.map(toRow));
    const { content, source } = await getContent();
    expect(source.kind).toBe('supabase');
    expect(content.projects.map((p) => p.slug)).toEqual(localContent.projects.map((p) => p.slug));
  });

  it('uses the bundled copy while Supabase still names screenshots from an older seed', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const [first, ...rest] = localContent.projects.map(toRow);
    const stale = { ...first!, media: [{ ...first!.media[0]!, src: `${first!.slug}/removed-screenshot.webp` }] };
    serve([stale, ...rest]);

    const { content, source } = await getContent();
    expect(source.kind).toBe('bundled');
    expect(unshippedMedia(content)).toEqual([]);
    expect(String(error.mock.calls[0]?.[1])).toContain(`${first!.slug}/removed-screenshot.webp`);
  });
});
