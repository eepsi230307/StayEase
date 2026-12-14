
import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import "./pages/MyBookings.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function MyBookings() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  // Fetch bookings and payments together
  const fetchBookings = async () => {
    try {
      setLoading(true);
      setMessage("");

      const token = localStorage.getItem("access_token");

      if (!token) {
        setBookings([]);
        setPayments([]);
        setMessage("Please login to view your bookings.");
        return;
      }

      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };

      const [bookingResponse, paymentResponse] =
        await Promise.all([
          axios.get(`${API}/bookings/my-bookings`, config),
          axios.get(`${API}/payments/my-payments`, config),
        ]);

      setBookings(bookingResponse.data);
      setPayments(paymentResponse.data);
    } catch (error) {
      console.error(error);

      setMessage(
        error.response?.data?.detail ||
          "Unable to load your bookings."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  // Find the latest payment belonging to a booking
  const getBookingPayment = (bookingId) => {
    const matchingPayments = payments
      .filter(
        (payment) =>
          Number(payment.booking_id) === Number(bookingId)
      )
      .sort(
        (a, b) =>
          new Date(b.done_at || 0) -
          new Date(a.done_at || 0)
      );

    return matchingPayments[0] || null;
  };

  // Get readable payment status
  const getPaymentStatus = (booking) => {
    const payment = getBookingPayment(booking.id);

    if (!payment) {
      return booking.status?.toLowerCase() === "pending"
        ? "payment-pending"
        : "unpaid";
    }

    const status = payment.status?.toLowerCase();

    if (status === "successful") return "paid";
    if (status === "refunded") return "refunded";
    if (status === "pending") return "payment-pending";
    if (status === "failed") return "failed";
    if (status === "cancelled") return "payment-cancelled";

    return "unknown";
  };

  const getPaymentLabel = (status) => {
    const labels = {
      paid: "Paid",
      refunded: "Refunded",
      "payment-pending": "Payment Pending",
      unpaid: "Unpaid",
      failed: "Payment Failed",
      "payment-cancelled": "Payment Cancelled",
      unknown: "Unknown",
    };

    return labels[status] || "Unknown";
  };

  // Cancel booking
  const cancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    try {
      setCancellingId(bookingId);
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
      await fetchBookings();
    } catch (error) {
      console.error(error);

      setMessage(
        error.response?.data?.detail ||
          "Unable to cancel booking."
      );
    } finally {
      setCancellingId(null);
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
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Format price
  const formatPrice = (value) => {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "Not available";

    return amount.toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    });
  };

  // Check completed booking
  const isCompleted = (booking) => {
    if (!booking.check_out) return false;

    const checkout = new Date(booking.check_out);

    return (
      !Number.isNaN(checkout.getTime()) &&
      checkout <= new Date()
    );
  };

  // Booking status
  const getBookingStatus = (booking) => {
    const status = booking.status?.toLowerCase();

    if (status === "cancelled") return "cancelled";
    if (status === "expired") return "expired";
    if (status === "pending") return "pending";

    if (isCompleted(booking)) return "completed";

    return status || "unknown";
  };

  // Only pending and confirmed bookings can be cancelled
  const canCancelBooking = (booking) => {
    const status = booking.status?.toLowerCase();

    return (
      status === "pending" ||
      status === "confirmed"
    );
  };

  return (
    <>
      <Navbar />

      <main className="my-bookings-page">
        <section className="bookings-hero">
          <div className="bookings-hero-inner">
            <p className="bookings-eyebrow">
              <span>✦</span> YOUR STAY JOURNEY
            </p>

            <h1>
              My <span>Bookings</span>
            </h1>

            <p className="bookings-subtitle">
              All your reservations, together in one place.
              Select a booking to explore its complete details.
            </p>
          </div>

          <div className="bookings-hero-decoration" />
        </section>

        <section className="bookings-content">
          {message && (
            <div
              className={`booking-message ${
                message.toLowerCase().includes("success")
                  ? "message-success"
                  : ""
              }`}
              role="status"
            >
              {message}
            </div>
          )}

          {loading ? (
            <div className="booking-loading">
              <div className="loading-spinner" />
              <h2>Loading your reservations</h2>
              <p>Please wait a moment.</p>
            </div>
          ) : bookings.length === 0 ? (
            <div className="empty-bookings">
              <div className="empty-icon">✦</div>

              <p className="empty-eyebrow">
                YOUR NEXT CHAPTER AWAITS
              </p>

              <h2>No bookings yet</h2>

              <p>
                Your hotel reservations will appear here
                after you make your first booking.
              </p>

              <button
                className="explore-hotels-btn"
                onClick={() => navigate("/hotels")}
              >
                Explore Hotels <span>→</span>
              </button>
            </div>
          ) : (
            <div className="bookings-list">
              <div className="bookings-list-heading">
                <div>
                  <p className="section-kicker">
                    YOUR RESERVATIONS
                  </p>
                  <h2>Booking History</h2>
                </div>

                <span className="booking-count">
                  {bookings.length}{" "}
                  {bookings.length === 1
                    ? "booking"
                    : "bookings"}
                </span>
              </div>

              <div className="booking-list-items">
                {bookings.map((booking) => {
                  const status = getBookingStatus(booking);
                  const completed = status === "completed";
                  const payment = getBookingPayment(booking.id);
                  const paymentStatus = getPaymentStatus(booking);

                  return (
                    <article
                      className="booking-list-card"
                      key={booking.id}
                    >
                      <div className="booking-list-icon">
                        <span>✦</span>
                      </div>

                      <div className="booking-list-info">
                        <p className="booking-list-label">
                          HOTEL
                        </p>

                        <h3>
                          {booking.room?.hotel?.name ||
                            "Hotel not available"}
                        </h3>

                        {booking.room?.hotel?.location && (
                          <p className="booking-list-location">
                            <span>⌖</span>
                            {booking.room.hotel.location}
                          </p>
                        )}

                        <div className="booking-list-dates">
                          <div>
                            <span>
                              {booking.booking_type === "hourly"
                                ? "START"
                                : "CHECK-IN"}
                            </span>

                            <strong>
                              {formatDateTime(booking.check_in)}
                            </strong>
                          </div>

                          <span className="booking-list-arrow">
                            →
                          </span>

                          <div>
                            <span>
                              {booking.booking_type === "hourly"
                                ? "END"
                                : "CHECK-OUT"}
                            </span>

                            <strong>
                              {formatDateTime(booking.check_out)}
                            </strong>
                          </div>
                        </div>

                        {/* Room and guest details */}
                        <div className="booking-extra-details">
                          <div>
                            <span>ROOM</span>
                            <strong>
                              {booking.room?.room_number || "—"}
                            </strong>
                          </div>

                          <div>
                            <span>ROOM TYPE</span>
                            <strong>
                              {booking.room?.room_type || "—"}
                            </strong>
                          </div>

                          <div>
                            <span>GUESTS</span>
                            <strong>
                              {booking.guest_count ?? "—"}
                            </strong>
                          </div>

                          <div>
                            <span>BOOKING TYPE</span>
                            <strong>
                              {booking.booking_type === "hourly"
                                ? "Hourly"
                                : "Overnight"}
                            </strong>
                          </div>
                        </div>

                        {/* Price and payment details */}
                        <div className="booking-payment-details">
                          <div>
                            <span>TOTAL AMOUNT</span>
                            <strong>
                              {formatPrice(booking.total_price)}
                            </strong>
                          </div>

                          <div>
                            <span>PAYMENT STATUS</span>
                            <strong
                              className={`payment-label payment-${paymentStatus}`}
                            >
                              {getPaymentLabel(paymentStatus)}
                            </strong>
                          </div>

                          {payment?.payment_mode && (
                            <div>
                              <span>PAYMENT MODE</span>
                              <strong>
                                {payment.payment_mode}
                              </strong>
                            </div>
                          )}
                        </div>

                        <p className="booking-reference">
                          Booking ID: #{booking.id}
                        </p>
                      </div>

                      <div className="booking-list-actions">
                        <span
                          className={`booking-status status-${status}`}
                        >
                          <span className="status-dot" />
                          {status.charAt(0).toUpperCase() +
                            status.slice(1)}
                        </span>

                        <button
                          className="view-booking-btn"
                          onClick={() =>
                            navigate(
                              `/booking-details/${booking.id}`
                            )
                          }
                        >
                          View Booking <span>→</span>
                        </button>

                        {completed && (
                          <button
                            className="review-booking-btn"
                            onClick={() =>
                              navigate(`/review/${booking.id}`)
                            }
                          >
                            Write Review
                          </button>
                        )}

                        {canCancelBooking(booking) && (
                          <button
                            className="cancel-booking-btn"
                            onClick={() =>
                              cancelBooking(booking.id)
                            }
                            disabled={cancellingId === booking.id}
                          >
                            {cancellingId === booking.id
                              ? "Cancelling..."
                              : "Cancel Booking"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </>
  );
}

export default MyBookings;
