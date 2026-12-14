
import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

import "./PaymentHistory.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function PaymentHistory() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchPayments = async () => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setError("Please login to view your payment history.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(
        `${API}/payments/my-payments`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const sortedPayments = [...response.data].sort(
        (a, b) =>
          new Date(b.done_at) - new Date(a.done_at)
      );

      setPayments(sortedPayments);
      setError("");
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.detail ||
          "Unable to load payment history."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const formatDate = (value) => {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const formatPrice = (value) => {
    return Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Payment calculations
  const successfulPayments = payments.filter(
    (payment) => payment.status === "successful"
  );

  const refundedPayments = payments.filter(
    (payment) => payment.status === "refunded"
  );

  const failedPayments = payments.filter(
    (payment) => payment.status === "failed"
  );

  const cancelledPayments = payments.filter(
    (payment) => payment.status === "cancelled"
  );

  // Exclude refunded transactions from the net amount paid.
  const totalPaid = successfulPayments.reduce(
    (total, payment) =>
      total + Number(payment.amount_paid || 0),
    0
  );

  const totalRefunded = refundedPayments.reduce(
    (total, payment) =>
      total + Number(payment.amount_paid || 0),
    0
  );

  return (
    <>
      <Navbar />

      <main className="payment-history-page">
        <div className="payment-history-wrapper">

          <section className="payment-history-heading">
            <p className="payment-history-eyebrow">
              ✦ YOUR TRANSACTION RECORDS
            </p>

            <h1>
              My Payment <span>History</span>
            </h1>

            <p>
              View all your payments, refunds and transaction details
              in one convenient place.
            </p>
          </section>

          {loading && (
            <div className="payment-history-message">
              <div className="payment-history-spinner" />
              <p>Loading your payment history...</p>
            </div>
          )}

          {!loading && error && (
            <div className="payment-history-error">
              {error}
            </div>
          )}

          {!loading && !error && (
            <>
              <section className="payment-history-summary">

                <div className="payment-summary-card">
                  <span>Total Transactions</span>
                  <h2>{payments.length}</h2>
                  <p>All payment attempts</p>
                </div>

                <div className="payment-summary-card">
                  <span>Successful Payments</span>
                  <h2>{successfulPayments.length}</h2>
                  <p>Payments not refunded</p>
                </div>

                <div className="payment-summary-card">
                  <span>Net Amount Paid</span>
                  <h2>₹{formatPrice(totalPaid)}</h2>
                  <p>Excluding refunded payments</p>
                </div>

              </section>

              <section className="payment-history-card">

                <div className="payment-history-card-heading">
                  <div>
                    <p>TRANSACTION OVERVIEW</p>
                    <h2>All Transactions</h2>
                  </div>

                  <span>{payments.length} Records</span>
                </div>

                {payments.length === 0 ? (
                  <div className="payment-history-empty">
                    <div>₹</div>
                    <h3>No Payments Yet</h3>
                    <p>
                      Your payment transactions will appear here
                      after you make a booking payment.
                    </p>

                    <Link
                      to="/hotels"
                      className="payment-history-btn"
                    >
                      Explore Hotels
                    </Link>
                  </div>
                ) : (
                  <div className="payment-table-container">
                    <table className="payment-history-table">
                      <thead>
                        <tr>
                          <th>Payment ID</th>
                          <th>Booking ID</th>
                          <th>Payment Method</th>
                          <th>Date</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Details</th>
                        </tr>
                      </thead>

                      <tbody>
                        {payments.map((payment) => (
                          <tr key={payment.id}>
                            <td>#{payment.id}</td>
                            <td>#{payment.booking_id}</td>
                            <td>{payment.payment_mode}</td>
                            <td>{formatDate(payment.done_at)}</td>

                            <td className="payment-table-amount">
                              ₹{formatPrice(payment.amount_paid)}
                            </td>

                            <td>
                              <span
                                className={`payment-history-status status-${payment.status}`}
                              >
                                {payment.status}
                              </span>
                            </td>

                            <td>
                              <Link
                                to={`/booking-details/${payment.booking_id}`}
                                className="payment-view-link"
                              >
                                View Booking
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {payments.length > 0 && (
                <section className="payment-history-notes">
                  <h3>Transaction Summary</h3>

                  <p>
                    Successful payments:{" "}
                    <strong>{successfulPayments.length}</strong>
                  </p>

                  <p>
                    Refunded transactions:{" "}
                    <strong>{refundedPayments.length}</strong>
                  </p>

                  <p>
                    Total refunded amount:{" "}
                    <strong>₹{formatPrice(totalRefunded)}</strong>
                  </p>

                  <p>
                    Failed transactions:{" "}
                    <strong>{failedPayments.length}</strong>
                  </p>

                  <p>
                    Cancelled transactions:{" "}
                    <strong>{cancelledPayments.length}</strong>
                  </p>

                  <p>
                    All transactions shown here are records from
                    your StayEase account.
                  </p>
                </section>
              )}
            </>
          )}

          <div className="payment-history-footer">
            <Link to="/my-bookings">
              ← Back to My Bookings
            </Link>
          </div>

        </div>
      </main>

      <Footer />
    </>
  );
}

export default PaymentHistory;
