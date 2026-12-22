import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { updateProject } from "../lib/endpoints";
import { PageHeader } from "../components/AppLayout";
import { Badge, ErrorState, Spinner } from "../components/ui/Feedback";
import { useToast } from "../components/ui/Toast";
import { getProject } from "../lib/endpoints";

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");

  const project = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => getProject(projectId!),
    enabled: !!projectId,
  });

  const save = useMutation({
    mutationFn: () => updateProject(projectId!, { name: name.trim(), description: desc.trim() || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project", projectId] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      setEditing(false);
      toast("success", "Project updated.");
    },
    onError: (e) => toast("error", (e as Error).message),
  });

  if (project.isLoading) return <Spinner />;
  if (project.error || !project.data) {
    return <ErrorState message={(project.error as Error)?.message ?? "Project not found."} />;
  }
  const p = project.data;

  return (
    <div>
      <PageHeader
        title={p.name}
        subtitle={p.description ?? undefined}
        action={
          <div className="flex gap-2">
            <Link to={`/upload?project=${p.id}`} className="btn-primary">Upload audio</Link>
            <button
              className="btn-secondary"
              onClick={() => { setName(p.name); setDesc(p.description ?? ""); setEditing(true); }}
            >
              Edit
            </button>
          </div>
        }
      />
      <div className="card flex flex-wrap items-center gap-3 p-5 text-sm">
        <Badge tone={p.status === "active" ? "green" : "neutral"}>{p.status}</Badge>
        <span className="text-mist-400">
          Created {new Date(p.created_at).toLocaleDateString()} · updated {new Date(p.updated_at).toLocaleDateString()}
        </span>
      </div>

      {editing && (
        <div className="card mt-6 p-5">
          <h2 className="mb-4 font-semibold">Edit project</h2>
          <div className="space-y-4">
            <div>
              <label htmlFor="ename" className="label">Name</label>
              <input id="ename" className="input" value={name} maxLength={200}
                onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="edesc" className="label">Description</label>
              <textarea id="edesc" className="input min-h-20" maxLength={2000}
                value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <button className="btn-primary" disabled={save.isPending || !name.trim()} onClick={() => save.mutate()}>
                {save.isPending ? "Saving…" : "Save"}
              </button>
              <button className="btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
