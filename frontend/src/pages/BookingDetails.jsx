
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

import "./BookingDetails.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function BookingDetails() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [paymentHistoryLoading, setPaymentHistoryLoading] =
    useState(true);

  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // Payment states
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentError, setPaymentError] = useState("");

  // Common authorization headers
  const getAuthConfig = () => {
    const token = localStorage.getItem("access_token");

    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  // Fetch booking details
  const fetchBooking = async () => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setBooking(null);
      setMessage("Please login to view this booking.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(
        `${API}/bookings/${bookingId}`,
        getAuthConfig()
      );

      setBooking(response.data);
      setMessage("");
    } catch (error) {
      console.error(error);
      setBooking(null);

      setMessage(
        error.response?.data?.detail ||
          "Unable to load booking details."
      );
    } finally {
      setLoading(false);
    }
  };

  // Fetch payment history for logged-in customer
  const fetchPayments = async () => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setPayments([]);
      setPaymentHistoryLoading(false);
      return;
    }

    try {
      const response = await axios.get(
        `${API}/payments/my-payments`,
        getAuthConfig()
      );

      // Keep only payments belonging to this booking
      const bookingPayments = response.data.filter(
        (payment) =>
          Number(payment.booking_id) === Number(bookingId)
      );

      // Latest payment attempts first
      bookingPayments.sort(
        (a, b) =>
          new Date(b.done_at || 0) -
          new Date(a.done_at || 0)
      );

      setPayments(bookingPayments);
    } catch (error) {
      console.error(
        "Unable to fetch payment history:",
        error
      );

      setPayments([]);
    } finally {
      setPaymentHistoryLoading(false);
    }
  };

  // Load booking and payment information
  useEffect(() => {
    setLoading(true);
    setPaymentHistoryLoading(true);
    setPayments([]);
    setBooking(null);
    setMessage("");

    fetchBooking();
    fetchPayments();
  }, [bookingId]);

  // Process simulated payment
  const handlePayment = async () => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setPaymentError(
        "Please login before making a payment."
      );
      return;
    }

    if (booking?.status?.toLowerCase() !== "pending") {
      setPaymentError(
        "This booking is not awaiting payment."
      );
      return;
    }

    setPaymentLoading(true);
    setPaymentMessage("");
    setPaymentError("");

    try {
      const response = await axios.post(
        `${API}/payments/bookings/${bookingId}/payment`,
        {
          payment_mode: paymentMode,
          outcome: "success",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.status === "successful") {
        setPaymentMessage(
          "Payment successful! Your booking is confirmed."
        );
      }

      // Refresh booking and payment information
      await Promise.all([
        fetchBooking(),
        fetchPayments(),
      ]);
    } catch (error) {
      console.error(error);

      const detail = error.response?.data?.detail;

      setPaymentError(
        typeof detail === "string"
          ? detail
          : "Unable to process payment. Please try again."
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  // Cancel booking
  const cancelBooking = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    try {
      setCancelling(true);
      setMessage("");

      const token = localStorage.getItem("access_token");

      if (!token) {
        setMessage("Please login again.");
        return;
      }

      await axios.patch(
        `${API}/bookings/${bookingId}/cancel`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setMessage("Booking cancelled successfully.");

      await Promise.all([
        fetchBooking(),
        fetchPayments(),
      ]);
    } catch (error) {
      console.error(error);

      setMessage(
        error.response?.data?.detail ||
          "Unable to cancel booking."
      );
    } finally {
      setCancelling(false);
    }
  };

  // Format date and time
  const formatDateTime = (value) => {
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

  // Format price
  const formatPrice = (value) => {
    if (value === null || value === undefined) {
      return "Not available";
    }

    const amount = Number(value);

    if (!Number.isFinite(amount)) {
      return "Not available";
    }

    return amount.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Calculate number of nights
  const getNights = (checkInValue, checkOutValue) => {
    if (!checkInValue || !checkOutValue) {
      return "Not available";
    }

    const checkIn = new Date(checkInValue);
    const checkOut = new Date(checkOutValue);

    if (
      Number.isNaN(checkIn.getTime()) ||
      Number.isNaN(checkOut.getTime())
    ) {
      return "Not available";
    }

    return Math.max(
      0,
      Math.ceil(
        (checkOut - checkIn) /
          (1000 * 60 * 60 * 24)
      )
    );
  };

  // Booking status
  const status = String(
    booking?.status || "unknown"
  ).toLowerCase();

  const isHourly = booking?.booking_type === "hourly";

  const isCancelled = status === "cancelled";
  const isPending = status === "pending";
  const isConfirmed = status === "confirmed";
  const isExpired = status === "expired";

  // Only pending and confirmed bookings can be cancelled
  const canCancelBooking =
    (isPending || isConfirmed) &&
    !isCancelled &&
    !isExpired;

  const statusLabel =
    status.charAt(0).toUpperCase() + status.slice(1);

  // Latest payment attempt
  const latestPayment = payments[0] || null;

  const latestPaymentStatus =
    latestPayment?.status?.toLowerCase() || "unpaid";

  // Payment status labels
  const paymentStatusLabels = {
    successful: "Paid",
    refunded: "Refunded",
    pending: "Payment Pending",
    failed: "Failed",
    cancelled: "Cancelled",
  };

  const paymentStatusLabel =
    paymentStatusLabels[latestPaymentStatus] || "Unpaid";

  // Only show receipt when the latest payment is successful
  const successfulPayment =
    latestPaymentStatus === "successful"
      ? latestPayment
      : null;

  // Loading screen
  if (loading) {
    return (
      <>
        <Navbar />

        <main className="booking-details-page">
          <div className="booking-details-loading">
            <div className="booking-spinner" />

            <h2>Preparing your reservation</h2>

            <p>Loading your booking details...</p>
          </div>
        </main>

        <Footer />
      </>
    );
  }

  // Booking not found screen
  if (!booking) {
    return (
      <>
        <Navbar />

        <main className="booking-details-page">
          <div className="booking-details-error">
            <div className="details-error-icon">!</div>

            <p className="details-eyebrow">
              RESERVATION DETAILS
            </p>

            <h2>Booking Not Found</h2>

            <p>
              {message ||
                "We couldn't find this booking."}
            </p>

            <button
              className="details-primary-btn"
              onClick={() => navigate("/my-bookings")}
            >
              ← Back to My Bookings
            </button>
          </div>
        </main>

        <Footer />
      </>
    );
  }

  const hotel = booking.room?.hotel;
  const room = booking.room;

  return (
    <>
      <Navbar />

      <main className="booking-details-page">
        <div className="booking-details-wrapper">

          {/* Back button */}
          <button
            className="back-bookings-btn"
            onClick={() => navigate("/my-bookings")}
          >
            <span>←</span> Back to My Bookings
          </button>

          {/* Page heading */}
          <section className="details-page-heading">
            <p className="details-eyebrow">
              <span>✦</span> YOUR STAY, BEAUTIFULLY ARRANGED
            </p>

            <h1>
              Booking <span>Details</span>
            </h1>

            <p>
              Everything you need to know about your
              reservation, all in one place.
            </p>
          </section>

          <article className="booking-details-card">

            {/* Reservation header */}
            <header className="booking-details-header">
              <div>
                <p className="booking-details-label">
                  RESERVATION NUMBER
                </p>

                <h2>#{booking.id}</h2>

                <p className="booking-reference-date">
                  {isHourly ? "Hourly stay" : "Overnight stay"}
                </p>
              </div>

              <span
                className={`booking-details-status ${
                  isCancelled
                    ? "details-status-cancelled"
                    : ""
                }`}
              >
                <span className="details-status-dot" />
                {statusLabel}
              </span>
            </header>

            {/* Booking messages */}
            {message && (
              <div
                className={`booking-details-message ${
                  message.toLowerCase().includes("success")
                    ? "details-message-success"
                    : ""
                }`}
                role="status"
              >
                {message}
              </div>
            )}

            {/* Hotel Information */}
            <section className="details-section">
              <div className="details-section-heading">
                <span className="details-section-icon">
                  ✦
                </span>

                <div>
                  <p>YOUR DESTINATION</p>
                  <h3>Hotel Information</h3>
                </div>
              </div>

              <div className="details-grid">
                <div className="details-field details-field-wide">
                  <span>Hotel Name</span>
                  <strong>
                    {hotel?.name || "Not available"}
                  </strong>
                </div>

                <div className="details-field details-field-wide">
                  <span>Location</span>
                  <strong>
                    {hotel?.location || "Not available"}
                  </strong>
                </div>
              </div>
            </section>

            {/* Room Information */}
            <section className="details-section">
              <div className="details-section-heading">
                <span className="details-section-icon">
                  ⌂
                </span>

                <div>
                  <p>YOUR ACCOMMODATION</p>
                  <h3>Room Information</h3>
                </div>
              </div>

              <div className="details-grid">
                <div className="details-field">
                  <span>Room Number</span>
                  <strong>
                    {room?.room_number || "Not available"}
                  </strong>
                </div>

                <div className="details-field">
                  <span>Room Type</span>
                  <strong>
                    {room?.room_type || "Not available"}
                  </strong>
                </div>

                <div className="details-field">
                  <span>Air Conditioning</span>
                  <strong>
                    {room?.ac_type || "Not available"}
                  </strong>
                </div>

                <div className="details-field">
                  <span>Number of Guests</span>
                  <strong>
                    {booking.guest_count ?? "Not available"}
                  </strong>
                </div>

                <div className="details-field">
                  <span>Booking Type</span>
                  <strong>
                    {isHourly ? "Hourly Stay" : "Overnight Stay"}
                  </strong>
                </div>

                {booking.extra_beds > 0 && (
                  <div className="details-field">
                    <span>Extra Beds</span>
                    <strong>{booking.extra_beds}</strong>
                  </div>
                )}
              </div>
            </section>

            {/* Stay Information */}
            <section className="details-section">
              <div className="details-section-heading">
                <span className="details-section-icon">
                  ◷
                </span>

                <div>
                  <p>YOUR SCHEDULE</p>
                  <h3>Stay Information</h3>
                </div>
              </div>

              <div className="stay-dates">
                <div className="stay-date-item">
                  <span>
                    {isHourly ? "START TIME" : "CHECK-IN"}
                  </span>

                  <strong>
                    {formatDateTime(booking.check_in)}
                  </strong>
                </div>

                <div className="stay-date-connector">
                  <span />
                  <span>→</span>
                  <span />
                </div>

                <div className="stay-date-item">
                  <span>
                    {isHourly ? "END TIME" : "CHECK-OUT"}
                  </span>

                  <strong>
                    {formatDateTime(booking.check_out)}
                  </strong>
                </div>
              </div>

              <div className="details-grid details-stay-summary">
                {isHourly ? (
                  <>
                    <div className="details-field">
                      <span>Duration</span>

                      <strong>
                        {booking.duration_hours ?? "Not available"}{" "}
                        {booking.duration_hours === 1
                          ? "hour"
                          : "hours"}
                      </strong>
                    </div>

                    <div className="details-field">
                      <span>Hourly Rate</span>

                      <strong>
                        ₹{formatPrice(room?.hourly_price)}
                      </strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="details-field">
                      <span>Number of Nights</span>

                      <strong>
                        {getNights(
                          booking.check_in,
                          booking.check_out
                        )}
                      </strong>
                    </div>

                    <div className="details-field">
                      <span>Price per Night</span>

                      <strong>
                        ₹{formatPrice(room?.price)}
                      </strong>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Payment Information */}
            <section className="details-section payment-details-section">
              <div className="details-section-heading">
                <span className="details-section-icon">
                  ₹
                </span>

                <div>
                  <p>RESERVATION COST</p>
                  <h3>Payment Information</h3>
                </div>
              </div>

              <div className="payment-summary">
                <div className="payment-summary-row">
                  <span>
                    {isHourly
                      ? "Hourly Rate"
                      : "Room Rate per Night"}
                  </span>

                  <strong>
                    ₹
                    {formatPrice(
                      isHourly
                        ? room?.hourly_price
                        : room?.price
                    )}
                  </strong>
                </div>

                {booking.extra_beds > 0 && (
                  <div className="payment-summary-row">
                    <span>Extra Beds</span>
                    <strong>{booking.extra_beds}</strong>
                  </div>
                )}

                <div className="payment-summary-total">
                  <div>
                    <span>Total Amount</span>
                    <p>Final booking total</p>
                  </div>

                  <strong>
                    ₹{formatPrice(booking.total_price)}
                  </strong>
                </div>

                {/* Payment status */}
                <div className="payment-summary-row">
                  <span>Payment Status</span>

                  <strong
                    className={`payment-status-${latestPaymentStatus}`}
                  >
                    {paymentStatusLabel}
                  </strong>
                </div>

                {latestPayment?.payment_mode && (
                  <div className="payment-summary-row">
                    <span>Payment Method</span>
                    <strong>
                      {latestPayment.payment_mode}
                    </strong>
                  </div>
                )}
              </div>
            </section>

            {/* Customer Payment Form */}
            {isPending && (
              <section className="details-section payment-action-section">
                <div className="details-section-heading">
                  <span className="details-section-icon">
                    ₹
                  </span>

                  <div>
                    <p>PAYMENT</p>
                    <h3>Complete Your Payment</h3>
                  </div>
                </div>

                <p>
                  Select your preferred payment method to
                  confirm your reservation.
                </p>

                <div className="payment-form">
                  <label htmlFor="booking-payment-mode">
                    Select Payment Method
                  </label>

                  <select
                    id="booking-payment-mode"
                    value={paymentMode}
                    onChange={(e) =>
                      setPaymentMode(e.target.value)
                    }
                    disabled={paymentLoading}
                  >
                    <option value="UPI">UPI</option>
                    <option value="Card">
                      Credit / Debit Card
                    </option>
                    <option value="Net Banking">
                      Net Banking
                    </option>
                  </select>

                  {paymentMessage && (
                    <p
                      className="payment-success-message"
                      role="status"
                    >
                      {paymentMessage}
                    </p>
                  )}

                  {paymentError && (
                    <p
                      className="payment-error-message"
                      role="alert"
                    >
                      {paymentError}
                    </p>
                  )}

                  <button
                    type="button"
                    className="details-primary-btn"
                    onClick={handlePayment}
                    disabled={paymentLoading}
                  >
                    {paymentLoading
                      ? "Processing Payment..."
                      : `Pay ₹${formatPrice(booking.total_price)}`}
                  </button>

                  <small>
                    Demo payment only. No real money is transferred.
                  </small>
                </div>
              </section>
            )}

            {/* Confirmed payment message */}
            {isConfirmed && successfulPayment && (
              <div className="booking-details-message details-message-success">
                Payment recorded successfully. Your booking is confirmed.
              </div>
            )}

            {/* Payment Receipt */}
            {isConfirmed && successfulPayment && (
              <section className="details-section payment-receipt-section">
                <div className="details-section-heading">
                  <span className="details-section-icon">
                    ✓
                  </span>

                  <div>
                    <p>TRANSACTION DETAILS</p>
                    <h3>Payment Receipt</h3>
                  </div>
                </div>

                {paymentHistoryLoading ? (
                  <p>Loading payment receipt...</p>
                ) : (
                  <div className="payment-receipt">
                    <div className="payment-receipt-header">
                      <div>
                        <span>PAYMENT STATUS</span>

                        <strong className="payment-status-successful">
                          ✓ Successful
                        </strong>
                      </div>

                      <strong className="payment-receipt-amount">
                        ₹
                        {formatPrice(
                          successfulPayment.amount_paid
                        )}
                      </strong>
                    </div>

                    <div className="payment-receipt-grid">
                      <div className="payment-receipt-item">
                        <span>Payment ID</span>
                        <strong>
                          #{successfulPayment.id}
                        </strong>
                      </div>

                      <div className="payment-receipt-item">
                        <span>Booking ID</span>
                        <strong>
                          #{successfulPayment.booking_id}
                        </strong>
                      </div>

                      <div className="payment-receipt-item">
                        <span>Payment Method</span>
                        <strong>
                          {successfulPayment.payment_mode}
                        </strong>
                      </div>

                      <div className="payment-receipt-item">
                        <span>Transaction Date</span>
                        <strong>
                          {formatDateTime(
                            successfulPayment.done_at
                          )}
                        </strong>
                      </div>
                    </div>

                    <p className="payment-receipt-note">
                      This is a simulated payment receipt
                      generated by StayEase for demonstration
                      purposes.
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Payment History */}
            {payments.length > 0 && (
              <section className="details-section">
                <div className="details-section-heading">
                  <span className="details-section-icon">
                    ◷
                  </span>

                  <div>
                    <p>TRANSACTION HISTORY</p>
                    <h3>Payment History</h3>
                  </div>
                </div>

                {paymentHistoryLoading ? (
                  <p>Loading payment history...</p>
                ) : (
                  <div className="payment-attempt-list">
                    {payments.map((payment) => (
                      <div
                        className="payment-attempt-item"
                        key={payment.id}
                      >
                        <div>
                          <strong>
                            Payment #{payment.id}
                          </strong>

                          <span>
                            {payment.payment_mode} ·{" "}
                            {formatDateTime(payment.done_at)}
                          </span>
                        </div>

                        <div>
                          <strong
                            className={`payment-status-${payment.status?.toLowerCase()}`}
                          >
                            {payment.status
                              ? payment.status
                                  .charAt(0)
                                  .toUpperCase() +
                                payment.status.slice(1)
                              : "Unknown"}
                          </strong>

                          <span>
                            ₹{formatPrice(payment.amount_paid)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Cancelled booking message */}
            {isCancelled && (
              <div className="booking-details-message">
                This booking has been cancelled. Payment is no
                longer available.
              </div>
            )}

            {/* Expired booking message */}
            {isExpired && (
              <div className="booking-details-message">
                This booking has expired. Please create a new
                reservation if you still need a room.
              </div>
            )}

            {/* Footer and navigation */}
            <footer className="booking-details-footer">
              <p>
                Need to review another reservation? Return to
                your booking history at any time.
              </p>

              <div className="booking-details-actions">
                <button
                  className="details-secondary-btn"
                  onClick={() => navigate("/my-bookings")}
                >
                  My Bookings
                </button>

                {canCancelBooking && (
                  <button
                    className="cancel-details-btn"
                    onClick={cancelBooking}
                    disabled={cancelling || paymentLoading}
                  >
                    {cancelling
                      ? "Cancelling..."
                      : "Cancel Booking"}
                  </button>
                )}
              </div>
            </footer>
          </article>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default BookingDetails;
