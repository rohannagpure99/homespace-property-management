import { useEffect, useState } from "react";

async function assignmentRequest(api, path, { method = "GET", body, signal } = {}) {
  const token = localStorage.getItem("token");
  if (!token) throw new Error("Sign in as a manager to manage assignments.");

  const response = await fetch(`${api}${path}`, {
    method,
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;

  const result = await response.json().catch(() => null);
  if (response.status === 401 || response.status === 403) {
    throw new Error("Your session does not have access to this team assignment. Check that you are signed in as the assigned manager.");
  }
  if (response.status === 404 && path === "/property-assignments/managed") {
    throw new Error("The running backend does not have the team assignments endpoint. Restart the backend with the current HomeSpace build, then retry.");
  }
  if (!response.ok) {
    throw new Error(result?.message || result?.detail || "The assignment service could not complete the request.");
  }
  return result;
}

export default function ManagerAssignments({ api, properties }) {
  const [assignments, setAssignments] = useState(null);
  const [agents, setAgents] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState(null);
  const [agentId, setAgentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadAssignments() {
      try {
        const options = { signal: controller.signal };
        const [teamAssignments, teamAgents] = await Promise.all([
          assignmentRequest(api, "/property-assignments/managed", options),
          assignmentRequest(api, "/property-assignees", options),
        ]);
        if (!Array.isArray(teamAssignments) || !Array.isArray(teamAgents)) {
          throw new Error("The assignment service returned an unexpected response.");
        }
        setAssignments(teamAssignments);
        setAgents(teamAgents);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error.message);
      }
    }

    loadAssignments();
    return () => controller.abort();
  }, [api, retry]);

  function openAssignment(assignment) {
    setSelected(assignment);
    setAgentId(assignment.assignedUserRole === "AGENT" ? String(assignment.assignedUserId) : "");
    setSaveError("");
    setMessage("");
  }

  async function saveAssignment(remove) {
    if (!selected || saving || (!remove && !agentId)) return;
    setSaving(true);
    setSaveError("");
    try {
      const suffix = remove ? "assignment" : "assign";
      const updated = await assignmentRequest(api, `/properties/${selected.propertyId}/${suffix}`, {
        method: remove ? "DELETE" : "PATCH",
        body: remove ? undefined : { userId: Number(agentId) },
      });
      const entry = updated ?? { propertyId: selected.propertyId };
      setAssignments((current) => current.map((assignment) =>
        assignment.propertyId === selected.propertyId ? entry : assignment));
      setSelected(null);
      setMessage(remove ? "Agent unassigned." : "Assignment saved.");
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const propertyNames = new Map(properties.map((property) => [property.id, property.propertyName]));
  const propertyName = (id) => propertyNames.get(id) || `Property #${id}`;

  return (
    <section className="panel" aria-labelledby="manager-assignments-heading">
      <h2 id="manager-assignments-heading">Team property assignments</h2>
      <p className="text-secondary">Assign agents to properties managed by your team.</p>
      {loadError && (
        <div className="alert alert-warning d-flex flex-wrap align-items-center gap-3" role="alert">
          <span>{loadError}</span>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => {
            setLoadError("");
            setRetry((attempt) => attempt + 1);
          }}>Retry</button>
        </div>
      )}
      {!assignments && !loadError && <p role="status">Loading team assignments…</p>}
      {assignments?.length === 0 && <p>A Super Admin can assign a property to you from Properties.</p>}
      {message && <p className="text-success" role="status">{message}</p>}

      {selected && (
        <form className="border rounded p-3 mb-4" onSubmit={(event) => {
          event.preventDefault();
          saveAssignment(false);
        }}>
          <h3 className="h5">Manage assignment for {propertyName(selected.propertyId)}</h3>
          <label className="form-label" htmlFor="manager-team-agent">Team agent</label>
          <select id="manager-team-agent" className="form-select mb-3" value={agentId}
            disabled={saving} onChange={(event) => setAgentId(event.target.value)}>
            <option value="">Select an agent</option>
            {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.email}</option>)}
          </select>
          {agents.length === 0 && <p>A Super Admin can add agents to your team from User Management.</p>}
          {saveError && <p className="text-danger" role="alert">{saveError}</p>}
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={saving || !agentId}>Save assignment</button>
            {selected.assignedUserRole === "AGENT" && (
              <button type="button" className="btn btn-outline-danger" disabled={saving}
                onClick={() => saveAssignment(true)}>Unassign agent</button>
            )}
            <button type="button" className="btn btn-outline-secondary" disabled={saving}
              onClick={() => setSelected(null)}>Cancel</button>
          </div>
        </form>
      )}

      {assignments?.length > 0 && (
        <div className="table-responsive">
          <table className="table align-middle">
            <thead><tr><th scope="col">Property</th><th scope="col">Assigned agent</th>
              <th scope="col" className="text-end">Action</th></tr></thead>
            <tbody>
              {assignments.map((assignment) => (
                <tr key={assignment.propertyId}>
                  <th scope="row">{propertyName(assignment.propertyId)}</th>
                  <td>{assignment.assignedUserRole === "AGENT" ? assignment.assignedUserEmail : "Unassigned"}</td>
                  <td className="text-end">
                    <button type="button" className="btn btn-primary btn-sm text-nowrap" disabled={saving}
                      onClick={() => openAssignment(assignment)}>Manage Assignment</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
