import  { useState, useEffect, useCallback } from "react";
import {
    Search,
    RefreshCw,
    CheckCircle,
    XCircle,
    Clock,
    ClipboardList
} from "lucide-react";

import RejectionModal from "./RejectionModal";
import "./AssignmentRequests.css";

// Backend API configuration
const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:8080"
).replace(/\/+$/, "");

const ASSIGNMENT_API = `${API_URL}/api/assignment-requests`;

// Common function for authenticated API requests
async function assignmentApi(path = "", options = {}) {

    const token = localStorage.getItem("token");

    if (!token) {
        throw new Error("Please login again to continue.");
    }

    const response = await fetch(`${ASSIGNMENT_API}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...options.headers
        }
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const defaultMessage =
            response.status === 401
                ? "Your session has expired. Please login again."
                : response.status === 403
                ? "You do not have permission to perform this action."
                : response.status === 409
                ? "This request or property has already been processed."
                : "Unable to complete the request.";

        throw new Error(
            data?.message || data?.detail || defaultMessage
        );
    }

    return data;
}

export default function AssignmentRequests() {

    // Assignment request data
    const [requests, setRequests] = useState([]);

    // Search and filter
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");

    // Loading and notification states
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Selected request for approval or rejection
    const [approvalRequest, setApprovalRequest] = useState(null);
    const [rejectionRequest, setRejectionRequest] = useState(null);
    const [approvalRemarks, setApprovalRemarks] = useState("");
    const [modalError, setModalError] = useState("");

    // ==========================================
    // 1. FETCH ALL ASSIGNMENT REQUESTS
    // ==========================================

    const fetchRequests = useCallback(async (showLoading = true) => {

        if (showLoading) {
            setLoading(true);
        }

        try {
            const data = await assignmentApi();

            setRequests(Array.isArray(data) ? data : []);
            setError("");

        } catch (err) {
            setError(err.message);

        } finally {
             setLoading(false);
        }

    }, []);

    // Load assignment requests when the page opens
// Refresh requests automatically every 30 seconds
useEffect(() => {

    const initialLoad = setTimeout(() => {
        fetchRequests(false);
    }, 0);

    const refreshInterval = setInterval(() => {
        fetchRequests(false);
    }, 30000);

    // Clear timers when the component is removed
    return () => {
        clearTimeout(initialLoad);
        clearInterval(refreshInterval);
    };

}, [fetchRequests]);

    // Automatically hide success messages
    useEffect(() => {

        if (!success) return;

        const timer = setTimeout(() => {
            setSuccess("");
        }, 5000);

        return () => clearTimeout(timer);

    }, [success]);

    // ==========================================
    // 2. OPEN APPROVAL CONFIRMATION
    // ==========================================

    const openApprovalModal = (request) => {

        setApprovalRequest(request);
        setApprovalRemarks("");
        setModalError("");
        setSuccess("");
    };

    // ==========================================
    // 3. APPROVE ASSIGNMENT REQUEST
    // ==========================================

    const handleApprove = async () => {

        if (!approvalRequest || processing) return;

        setProcessing(true);
        setModalError("");

        try {

            await assignmentApi(
                `/${approvalRequest.id}/approve`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        remarks: approvalRemarks.trim()
                    })
                }
            );

            setSuccess("Assignment request approved successfully.");

            setApprovalRequest(null);
            setApprovalRemarks("");

            // Refresh request list after approval
            await fetchRequests(false);

        } catch (err) {

            setModalError(err.message);
            await fetchRequests(false);

        } finally {
            setProcessing(false);
        }
    };

    // ==========================================
    // 4. OPEN REJECTION MODAL
    // ==========================================

    const openRejectionModal = (request) => {

        setRejectionRequest(request);
        setModalError("");
        setSuccess("");
    };

    // ==========================================
    // 5. REJECT ASSIGNMENT REQUEST
    // ==========================================

    const handleReject = async (rejectionReason, remarks) => {

        if (!rejectionRequest || processing) return;

        setProcessing(true);
        setModalError("");

        try {

            await assignmentApi(
                `/${rejectionRequest.id}/reject`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        rejectionReason,
                        remarks
                    })
                }
            );

            setSuccess("Assignment request rejected successfully.");

            setRejectionRequest(null);

            // Refresh request list after rejection
            await fetchRequests(false);

        } catch (err) {

            setModalError(err.message);
            await fetchRequests(false);

        } finally {
            setProcessing(false);
        }
    };

    // ==========================================
    // 6. CALCULATE REQUEST COUNTS
    // ==========================================

    const totalRequests = requests.length;

    const pendingRequests = requests.filter(
        (request) => request.status === "PENDING"
    ).length;

    const approvedRequests = requests.filter(
        (request) => request.status === "APPROVED"
    ).length;

    const rejectedRequests = requests.filter(
        (request) => request.status === "REJECTED"
    ).length;

    // ==========================================
    // 7. SEARCH AND FILTER REQUESTS
    // ==========================================

    const filteredRequests = requests.filter((request) => {

        const search = searchTerm.trim().toLowerCase();

        const matchesSearch = [
            request.propertyName,
            request.agentEmail,
            request.id
        ].some((value) =>
            String(value ?? "").toLowerCase().includes(search)
        );

        const matchesStatus =
            statusFilter === "ALL" ||
            request.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // ==========================================
    // 8. FORMAT DATE AND TIME
    // ==========================================

    const formatDate = (date) => {

        if (!date) return "—";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "—";
        }

        return parsedDate.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    // ==========================================
    // 9. ASSIGNMENT REQUEST PAGE UI
    // ==========================================

    return (

        <div className="assignment-page">

            {/* Page heading */}

            <div className="assignment-header">

                <div>
                    <h2>Assignment Requests</h2>

                    <p>
                        Review and manage property assignment
                        requests submitted by agents.
                    </p>
                </div>

                <button
                    type="button"
                    className="assignment-refresh-btn"
                    onClick={() => fetchRequests()}
                    disabled={loading || processing}
                >
                    <RefreshCw
                        size={17}
                        className={loading ? "assignment-spin" : ""}
                    />

                    Refresh
                </button>

            </div>

            {/* Summary cards */}

            <div className="assignment-summary">

                <div className="assignment-stat-card total">

                    <div className="assignment-stat-icon">
                        <ClipboardList size={24} />
                    </div>

                    <div>
                        <p>Total Requests</p>
                        <h3>{totalRequests}</h3>
                    </div>

                </div>

                <div className="assignment-stat-card pending">

                    <div className="assignment-stat-icon">
                        <Clock size={24} />
                    </div>

                    <div>
                        <p>Pending Requests</p>
                        <h3>{pendingRequests}</h3>
                    </div>

                </div>

                <div className="assignment-stat-card approved">

                    <div className="assignment-stat-icon">
                        <CheckCircle size={24} />
                    </div>

                    <div>
                        <p>Approved Requests</p>
                        <h3>{approvedRequests}</h3>
                    </div>

                </div>

                <div className="assignment-stat-card rejected">

                    <div className="assignment-stat-icon">
                        <XCircle size={24} />
                    </div>

                    <div>
                        <p>Rejected Requests</p>
                        <h3>{rejectedRequests}</h3>
                    </div>

                </div>

            </div>

            {/* Success and error messages */}

            {success && (
                <div
                    className="assignment-alert success"
                    role="status"
                >
                    <CheckCircle size={18} />
                    {success}
                </div>
            )}

            {error && (
                <div
                    className="assignment-alert error"
                    role="alert"
                >
                    <XCircle size={18} />
                    {error}
                </div>
            )}

            {/* Search and status filter */}

            <div className="assignment-toolbar">

                <div className="assignment-search">

                    <Search size={18} />

                    <input
                        type="text"
                        aria-label="Search assignment requests"
                        placeholder="Search property, agent or request ID..."
                        value={searchTerm}
                        onChange={(event) =>
                            setSearchTerm(event.target.value)
                        }
                    />

                </div>

                <select
                    aria-label="Filter requests by status"
                    value={statusFilter}
                    onChange={(event) =>
                        setStatusFilter(event.target.value)
                    }
                >
                    <option value="ALL">All Statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                </select>

            </div>

            {/* Assignment request table */}

            <div className="assignment-table-container">

                {loading ? (

                    <div className="assignment-empty">

                        <RefreshCw
                            size={30}
                            className="assignment-spin"
                        />

                        <p>Loading assignment requests...</p>

                    </div>

                ) : error && requests.length === 0 ? (

                    <div className="assignment-empty">
                        <p>Unable to load requests. Please try Refresh.</p>
                    </div>

                ) : filteredRequests.length === 0 ? (

                    <div className="assignment-empty">

                        <ClipboardList size={40} />

                        <h3>No assignment requests found</h3>

                        <p>
                            Requests submitted by agents will appear here.
                        </p>

                    </div>

                ) : (

                    <table className="assignment-table">

                        <thead>
                            <tr>
                                <th>Request ID</th>
                                <th>Property</th>
                                <th>Requested By</th>
                                <th>Requested Date</th>
                                <th>Status</th>
                                <th>Reviewed By</th>
                                <th>Reason / Remarks</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {filteredRequests.map((request) => (

                                <tr key={request.id}>

                                    <td>#{request.id}</td>

                                    <td>
                                        <strong>
                                            {request.propertyName}
                                        </strong>

                                        <small>
                                            Property ID: {request.propertyId}
                                        </small>
                                    </td>

                                    <td>
                                        {request.agentEmail}

                                        <small>
                                            Agent ID: {request.agentId}
                                        </small>
                                    </td>

                                    <td>
                                        {formatDate(request.requestedAt)}
                                    </td>

                                    <td>
                                        <span
                                            className={
                                                `assignment-status ${
                                                    request.status.toLowerCase()
                                                }`
                                            }
                                        >
                                            {request.status}
                                        </span>
                                    </td>

                                    <td>

                                        {request.reviewedByEmail || "—"}

                                        {request.reviewedByRole && (
                                            <small>
                                                {request.reviewedByRole
                                                    .replaceAll("_", " ")}
                                            </small>
                                        )}

                                        {request.reviewedAt && (
                                            <small>
                                                {formatDate(request.reviewedAt)}
                                            </small>
                                        )}

                                    </td>

                                    <td className="assignment-reason-cell">

                                        {request.rejectionReason && (
                                            <strong className="assignment-rejection-text">
                                                {request.rejectionReason}
                                            </strong>
                                        )}

                                        {request.remarks && (
                                            <small>{request.remarks}</small>
                                        )}

                                        {!request.rejectionReason &&
                                         !request.remarks && "—"}

                                    </td>

                                    <td>

                                        {request.status === "PENDING" ? (

                                            <div className="assignment-actions">

                                                <button
                                                    type="button"
                                                    className="assignment-approve-btn"
                                                    disabled={processing}
                                                    onClick={() =>
                                                        openApprovalModal(request)
                                                    }
                                                >
                                                    <CheckCircle size={15} />
                                                    Approve
                                                </button>

                                                <button
                                                    type="button"
                                                    className="assignment-reject-btn"
                                                    disabled={processing}
                                                    onClick={() =>
                                                        openRejectionModal(request)
                                                    }
                                                >
                                                    <XCircle size={15} />
                                                    Reject
                                                </button>

                                            </div>

                                        ) : (

                                            <span className="assignment-reviewed">
                                                Reviewed
                                            </span>

                                        )}

                                    </td>

                                </tr>

                            ))}

                        </tbody>

                    </table>

                )}

            </div>

            <div className="assignment-footer">

                Showing {filteredRequests.length} of{" "}
                {totalRequests} requests

            </div>

            {/* Approval confirmation popup */}

            {approvalRequest && (

                <div className="assignment-modal-overlay">

                    <div
                        className="assignment-approval-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="assignment-approval-title"
                    >

                        <div className="assignment-approval-icon">
                            <CheckCircle size={32} />
                        </div>

                        <h3 id="assignment-approval-title">
                            Approve Assignment Request
                        </h3>

                        <p>
                            Are you sure you want to assign this
                            property to the requested agent?
                        </p>

                        <div className="assignment-approval-details">

                            <p>
                                <strong>Property:</strong>{" "}
                                {approvalRequest.propertyName}
                            </p>

                            <p>
                                <strong>Agent:</strong>{" "}
                                {approvalRequest.agentEmail}
                            </p>

                        </div>

                        <label htmlFor="approval-remarks">
                            Approval Remarks (Optional)
                        </label>

                        <textarea
                            id="approval-remarks"
                            rows={3}
                            maxLength={2000}
                            disabled={processing}
                            placeholder="Enter approval remarks..."
                            value={approvalRemarks}
                            onChange={(event) =>
                                setApprovalRemarks(event.target.value)
                            }
                        />

                        {modalError && (
                            <div
                                className="assignment-alert error"
                                role="alert"
                            >
                                {modalError}
                            </div>
                        )}

                        <div className="assignment-modal-actions">

                            <button
                                type="button"
                                className="assignment-cancel-btn"
                                disabled={processing}
                                onClick={() => setApprovalRequest(null)}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="assignment-approve-btn"
                                disabled={processing}
                                onClick={handleApprove}
                            >
                                {processing
                                    ? "Approving..."
                                    : "Confirm Approval"}
                            </button>

                        </div>

                    </div>

                </div>

            )}

            {/* Reusable rejection popup */}

            {rejectionRequest && (

                <RejectionModal
                    request={rejectionRequest}
                    processing={processing}
                    error={modalError}
                    onClose={() => {
                        if (!processing) {
                            setRejectionRequest(null);
                        }
                    }}
                    onConfirm={handleReject}
                />

            )}

        </div>

    );
}
