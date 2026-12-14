
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

import "./BookingConfirmation.css";

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function BookingConfirmation() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Payment states
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentError, setPaymentError] = useState("");

  // Fetch booking details
  const fetchBooking = async () => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setError("Please log in to view your booking confirmation.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(
        `${API_URL}/bookings/${bookingId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setBooking(response.data);
      setError("");
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : "Unable to load this booking. Please check My Bookings."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooking();
  }, [bookingId]);

  // Process simulated payment
  const handlePayment = async () => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setPaymentError("Please log in before making a payment.");
      return;
    }

    if (booking?.status !== "pending") {
      setPaymentError("This booking is not awaiting payment.");
      return;
    }

    setPaymentLoading(true);
    setPaymentMessage("");
    setPaymentError("");

    try {
      const response = await axios.post(
        `${API_URL}/payments/bookings/${bookingId}/payment`,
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

      // Refresh booking details from backend
      const updatedBooking = await axios.get(
        `${API_URL}/bookings/${bookingId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setBooking(updatedBooking.data);
    } catch (err) {
      const detail = err.response?.data?.detail;

      setPaymentError(
        typeof detail === "string"
          ? detail
          : "Unable to process payment. Please try again."
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  // Format date and time
  const formatDateTime = (value) => {
    if (!value) return "N/A";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // Format price
  const formatPrice = (value) => {
    if (value === null || value === undefined || value === "") {
      return "N/A";
    }

    const amount = Number(value);

    if (!Number.isFinite(amount)) return "N/A";

    return amount.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Capitalize booking status
  const getStatus = (value) => {
    const status = String(value || "unknown");

    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const bookingType =
    booking?.booking_type ?? booking?.bookingType ?? "overnight";

  const isHourly = bookingType === "hourly";
  const room = booking?.room;
  const hotel = booking?.hotel ?? room?.hotel;

  // Loading screen
  if (loading) {
    return (
      <>
        <Navbar />

        <main className="confirmation-page">
          <div className="confirmation-card confirmation-state">
            <div className="confirmation-spinner" />

            <h1>Loading Your Booking</h1>

            <p>
              Please wait while we retrieve your reservation.
            </p>
          </div>
        </main>

        <Footer />
      </>
    );
  }

  // Error screen
  if (error || !booking) {
    return (
      <>
        <Navbar />

        <main className="confirmation-page">
          <div className="confirmation-card confirmation-state">
            <div className="confirmation-warning">!</div>

            <h1>Unable to Load Booking</h1>

            <p className="confirmation-message">
              {error || "Booking details could not be found."}
            </p>

            <div className="confirmation-actions">
              <button onClick={() => navigate("/my-bookings")}>
                Go to My Bookings
              </button>

              <button
                className="secondary-btn"
                onClick={() => navigate("/hotels")}
              >
                Explore Hotels
              </button>
            </div>
          </div>
        </main>

        <Footer />
      </>
    );
  }

  // Booking status
  const status = String(booking.status || "unknown").toLowerCase();

  const isConfirmed = status === "confirmed";
  const isCancelled = status === "cancelled";
  const isPending = status === "pending";

  const guestCount =
    booking.guest_count ?? booking.guestCount ?? 1;

  const extraBeds = Number(
    booking.extra_beds ?? booking.extraBeds ?? 0
  );

  const totalAmount =
    booking.total_price ??
    booking.total_amount ??
    booking.totalPrice;

  return (
    <>
      <Navbar />

      <main className="confirmation-page">
        <div className="confirmation-card">

          {/* Booking status icon */}
          <div
            className={
              isConfirmed
                ? "success-icon"
                : "confirmation-warning"
            }
          >
            {isConfirmed ? "✓" : "!"}
          </div>

          <span className="confirmation-eyebrow">
            STAYEASE · RESERVATION
          </span>

          <h1>
            {isConfirmed
              ? "Booking Confirmed!"
              : isCancelled
                ? "Booking Cancelled"
                : "Booking Details"}
          </h1>

          <p className="confirmation-message">
            {isConfirmed
              ? "Your reservation has been confirmed successfully."
              : isCancelled
                ? "This reservation has been cancelled."
                : "Your reservation is waiting for payment."}
          </p>

          {/* Booking reference */}
          <div className="confirmation-reference">
            <span>BOOKING REFERENCE</span>

            <strong>SE-{booking.id ?? bookingId}</strong>
          </div>

          {/* Booking receipt */}
          <div className="receipt">
            <h2>Booking Receipt</h2>

            <div className="receipt-row">
              <span>Hotel</span>
              <strong>
                {hotel?.name || "Your selected hotel"}
              </strong>
            </div>

            {hotel?.location && (
              <div className="receipt-row">
                <span>Location</span>
                <strong>{hotel.location}</strong>
              </div>
            )}

            <div className="receipt-row">
              <span>Room Number</span>
              <strong>{room?.room_number ?? "N/A"}</strong>
            </div>

            <div className="receipt-row">
              <span>Room Type</span>
              <strong>{room?.room_type || "N/A"}</strong>
            </div>

            <div className="receipt-row">
              <span>Booking Type</span>
              <strong>
                {isHourly ? "Hourly Stay" : "Overnight Stay"}
              </strong>
            </div>

            <div className="receipt-row">
              <span>Guests</span>
              <strong>{guestCount}</strong>
            </div>

            {isHourly ? (
              <>
                <div className="receipt-row">
                  <span>Duration</span>
                  <strong>
                    {booking.duration_hours ??
                      booking.duration ??
                      "N/A"} hour(s)
                  </strong>
                </div>

                <div className="receipt-row">
                  <span>Hourly Rate</span>
                  <strong>
                    ₹{formatPrice(room?.hourly_price)} / hour
                  </strong>
                </div>

                {extraBeds > 0 && (
                  <div className="receipt-row">
                    <span>Extra Beds</span>
                    <strong>{extraBeds}</strong>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="receipt-row">
                  <span>Nightly Rate</span>
                  <strong>
                    ₹{formatPrice(room?.price)} / night
                  </strong>
                </div>

                {extraBeds > 0 && (
                  <div className="receipt-row">
                    <span>Extra Beds</span>
                    <strong>{extraBeds}</strong>
                  </div>
                )}
              </>
            )}

            <div className="receipt-row">
              <span>Check-in</span>
              <strong>
                {formatDateTime(
                  booking.check_in ?? booking.checkIn
                )}
              </strong>
            </div>

            <div className="receipt-row">
              <span>Check-out</span>
              <strong>
                {formatDateTime(
                  booking.check_out ?? booking.checkOut
                )}
              </strong>
            </div>

            <div className="receipt-row">
              <span>Booking Status</span>

              <strong
                className={
                  isConfirmed
                    ? "status-confirmed-text"
                    : "status-other-text"
                }
              >
                {getStatus(status)}
              </strong>
            </div>

            <div className="total-row">
              <span>Total Amount</span>

              <strong>
                ₹{formatPrice(totalAmount)}
              </strong>
            </div>
          </div>

          {/* Customer payment section */}
          {isPending && (
            <div className="confirmation-payment-section">

              <h2>Complete Your Payment</h2>

              <p>
                Select your preferred payment method to confirm
                your reservation.
              </p>

              <div className="confirmation-payment-form">

                <label htmlFor="payment-mode">
                  Select Payment Method
                </label>

                <select
                  id="payment-mode"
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
                  <p className="confirmation-payment-success">
                    {paymentMessage}
                  </p>
                )}

                {paymentError && (
                  <p className="confirmation-payment-error">
                    {paymentError}
                  </p>
                )}

                <button
                  onClick={handlePayment}
                  disabled={paymentLoading}
                >
                  {paymentLoading
                    ? "Processing Payment..."
                    : `Pay ₹${formatPrice(totalAmount)}`}
                </button>

                <small>
                  Demo payment only. No real money is transferred.
                </small>

              </div>
            </div>
          )}

          {/* Confirmed payment message */}
          {isConfirmed && (
            <p className="confirmation-payment-note">
              Your payment has been recorded successfully and
              your booking is confirmed.
            </p>
          )}

          {/* Cancelled booking message */}
          {isCancelled && (
            <p className="confirmation-payment-note">
              This booking is cancelled. No further payment
              can be made for this reservation.
            </p>
          )}

          {/* Navigation */}
          <div className="confirmation-actions">

            <button onClick={() => navigate("/my-bookings")}>
              View My Bookings
            </button>

            <button
              className="secondary-btn"
              onClick={() => navigate("/hotels")}
            >
              Explore More Hotels
            </button>

          </div>

        </div>
      </main>

      <Footer />
    </>
  );
}

export default BookingConfirmation;
