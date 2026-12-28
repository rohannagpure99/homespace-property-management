
import { useState, useEffect, useRef } from "react";
import {
    X,
    AlertTriangle,
    XCircle
} from "lucide-react";

import "./RejectionModal.css";

// Rejection reasons supported by the backend
const REJECTION_REASONS = [
    "Property already assigned",
    "Agent workload is too high",
    "Property is no longer available",
    "Agent location or territory mismatch",
    "Insufficient experience",
    "Other"
];

export default function RejectionModal({
    request,
    processing,
    error,
    onClose,
    onConfirm
}) {

    // Store selected rejection reason
    const [rejectionReason, setRejectionReason] = useState("");

    // Store additional remarks
    const [remarks, setRemarks] = useState("");

    // Store frontend validation message
    const [validationError, setValidationError] = useState("");

    const reasonRef = useRef(null);

    // Focus the reason field when the popup opens
    useEffect(() => {
        reasonRef.current?.focus();
    }, []);

    // Close the popup using Escape key
    useEffect(() => {

        const handleEscape = (event) => {

            if (event.key === "Escape" && !processing) {
                onClose();
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener(
                "keydown",
                handleEscape
            );
        };

    }, [processing, onClose]);

    // ==========================================
    // 1. VALIDATE AND SUBMIT REJECTION
    // ==========================================

    const handleSubmit = async (event) => {

        event.preventDefault();

        if (processing) return;

        setValidationError("");

        // Rejection reason is mandatory
        if (!rejectionReason) {

            setValidationError(
                "Please select a rejection reason."
            );

            return;
        }

        // Explanation is mandatory for Other reason
        if (
            rejectionReason === "Other" &&
            !remarks.trim()
        ) {

            setValidationError(
                "Please provide an explanation for the rejection."
            );

            return;
        }

        // Match backend remarks length validation
        if (remarks.length > 2000) {

            setValidationError(
                "Remarks cannot exceed 2000 characters."
            );

            return;
        }

        // Send validated data to parent component
        await onConfirm(
            rejectionReason,
            remarks.trim()
        );
    };

    // Check whether the form is valid
    const isFormValid =
        rejectionReason !== "" &&
        (
            rejectionReason !== "Other" ||
            remarks.trim() !== ""
        ) &&
        remarks.length <= 2000;

    if (!request) return null;

    // ==========================================
    // 2. REJECTION POPUP UI
    // ==========================================

    return (

        <div className="rejection-modal-overlay">

            <div
                className="rejection-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="rejection-modal-title"
            >

                {/* Popup heading */}

                <div className="rejection-modal-header">

                    <div className="rejection-heading">

                        <div className="rejection-warning-icon">
                            <AlertTriangle size={24} />
                        </div>

                        <div>

                            <h3 id="rejection-modal-title">
                                Reject Assignment Request
                            </h3>

                            <p>
                                Please provide a reason for rejection.
                            </p>

                        </div>

                    </div>

                    <button
                        type="button"
                        className="rejection-close-btn"
                        aria-label="Close rejection popup"
                        disabled={processing}
                        onClick={onClose}
                    >
                        <X size={22} />
                    </button>

                </div>

                {/* Property and agent details */}

                <div className="rejection-request-details">

                    <div className="rejection-detail-item">

                        <span>Request ID</span>

                        <strong>#{request.id}</strong>

                    </div>

                    <div className="rejection-detail-item">

                        <span>Property Name</span>

                        <strong>{request.propertyName}</strong>

                    </div>

                    <div className="rejection-detail-item">

                        <span>Requested By</span>

                        <strong>{request.agentEmail}</strong>

                    </div>

                </div>

                {/* Rejection reason form */}

                <form
                    className="rejection-form"
                    onSubmit={handleSubmit}
                >

                    <div className="rejection-form-group">

                        <label htmlFor="rejection-reason">

                            Rejection Reason

                            <span className="rejection-required">
                                *
                            </span>

                        </label>

                        <select
                            id="rejection-reason"
                            ref={reasonRef}
                            value={rejectionReason}
                            disabled={processing}
                            required
                            onChange={(event) => {

                                setRejectionReason(
                                    event.target.value
                                );

                                setValidationError("");
                            }}
                        >

                            <option value="">
                                Select rejection reason
                            </option>

                            {REJECTION_REASONS.map((reason) => (

                                <option
                                    key={reason}
                                    value={reason}
                                >
                                    {reason}
                                </option>

                            ))}

                        </select>

                    </div>

                    {/* Additional remarks */}

                    <div className="rejection-form-group">

                        <label htmlFor="rejection-remarks">

                            {rejectionReason === "Other"
                                ? "Rejection Explanation"
                                : "Additional Remarks (Optional)"}

                            {rejectionReason === "Other" && (

                                <span className="rejection-required">
                                    *
                                </span>

                            )}

                        </label>

                        <textarea
                            id="rejection-remarks"
                            rows={4}
                            maxLength={2000}
                            value={remarks}
                            disabled={processing}
                            required={rejectionReason === "Other"}
                            placeholder={
                                rejectionReason === "Other"
                                    ? "Explain why you are rejecting this request..."
                                    : "Enter additional remarks..."
                            }
                            onChange={(event) => {

                                setRemarks(event.target.value);
                                setValidationError("");
                            }}
                        />

                        <span className="rejection-character-count">

                            {remarks.length}/2000 characters

                        </span>

                    </div>

                    {/* Information message */}

                    <div className="rejection-information">

                        <AlertTriangle size={18} />

                        <p>
                            The rejection reason and remarks will be
                            visible to the agent. Once rejected, this
                            request cannot be approved again.
                        </p>

                    </div>

                    {/* Validation and backend error messages */}

                    {(validationError || error) && (

                        <div
                            className="rejection-error"
                            role="alert"
                        >

                            <XCircle size={17} />

                            {validationError || error}

                        </div>

                    )}

                    {/* Popup action buttons */}

                    <div className="rejection-modal-footer">

                        <button
                            type="button"
                            className="rejection-cancel-btn"
                            disabled={processing}
                            onClick={onClose}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="rejection-confirm-btn"
                            disabled={!isFormValid || processing}
                        >

                            <XCircle size={17} />

                            {processing
                                ? "Rejecting..."
                                : "Confirm Rejection"}

                        </button>

                    </div>

                </form>

            </div>

        </div>

    );
}
