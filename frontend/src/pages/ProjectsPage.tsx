import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderPlus, FolderOpen } from "lucide-react";
import { createProject, deleteProject, listProjects } from "../lib/endpoints";
import { PageHeader } from "../components/AppLayout";
import { EmptyState, ErrorState, Spinner } from "../components/ui/Feedback";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import Modal from "../components/ui/Modal";

export default function ProjectsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const projects = useQuery({ queryKey: ["projects"], queryFn: listProjects });

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => createProject(name.trim(), desc.trim() || undefined),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      setCreateOpen(false); setName(""); setDesc("");
      toast("success", "Project created.");
    },
    onError: (e) => toast("error", (e as Error).message),
  });

  const del = useMutation({
    mutationFn: (id: string) => deleteProject(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      setDeleteId(null);
      toast("success", "Project deleted.");
    },
    onError: (e) => { setDeleteId(null); toast("error", (e as Error).message); },
  });

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Organize audio and separation jobs."
        action={
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <FolderPlus className="h-4 w-4" /> New project
          </button>
        }
      />

      {projects.isLoading && <Spinner />}
      {projects.error && <ErrorState message={(projects.error as Error).message} onRetry={() => projects.refetch()} />}
      {projects.data?.length === 0 && (
        <EmptyState
          icon={<FolderOpen className="h-8 w-8" />}
          title="No projects yet"
          body="Projects keep related uploads and jobs together."
          action={<button className="btn-primary mt-2" onClick={() => setCreateOpen(true)}>Create project</button>}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.data?.map((p) => (
          <div key={p.id} className="card group p-5">
            <Link to={`/projects/${p.id}`} className="block">
              <h3 className="font-semibold hover:text-accent-300">{p.name}</h3>
              {p.description && <p className="mt-1 line-clamp-2 text-sm text-mist-400">{p.description}</p>}
              <p className="mt-3 text-2xs text-mist-500">
                {p.status} · updated {new Date(p.updated_at).toLocaleDateString()}
              </p>
            </Link>
            <div className="mt-3 flex gap-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <Link to={`/projects/${p.id}`} className="btn-ghost px-2 py-1 text-xs">Open</Link>
              <button className="btn-ghost px-2 py-1 text-xs text-red-400" onClick={() => setDeleteId(p.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New project">
        <form
          onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(); }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="pname" className="label">Name</label>
            <input id="pname" className="input" required maxLength={200}
              value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Podcast episode 12" />
          </div>
          <div>
            <label htmlFor="pdesc" className="label">Description <span className="text-mist-500">(optional)</span></label>
            <textarea id="pdesc" className="input min-h-20" maxLength={2000}
              value={desc} onChange={(e) => setDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={create.isPending || !name.trim()}>
              {create.isPending ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete project?"
        body="This deletes the project and its uploads/jobs metadata. Storage objects are removed best-effort. This cannot be undone."
        confirmLabel="Delete project"
        danger
        busy={del.isPending}
        onConfirm={() => deleteId && del.mutate(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
