
import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

import "./CustomerDashboard.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function CustomerDashboard() {
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Fetch customer bookings and payments
  async function fetchDashboardData() {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setError("Please login to view your dashboard.");
      setLoading(false);
      return;
    }

    const config = {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };

    try {
      const [bookingResponse, paymentResponse] =
        await Promise.all([
          axios.get(`${API}/bookings/my-bookings`, config),
          axios.get(`${API}/payments/my-payments`, config),
        ]);

      setBookings(
        Array.isArray(bookingResponse.data)
          ? bookingResponse.data
          : []
      );

      setPayments(
        Array.isArray(paymentResponse.data)
          ? paymentResponse.data
          : []
      );

      setError("");
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to load dashboard details. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Format dates
  function formatDate(date) {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  // Format currency
  function formatCurrency(amount) {
    return `₹${Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;
  }

  // Format status text
  function titleCase(status) {
    if (!status) return "Unknown";

    return status
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  // Sort bookings by creation date
  const recentBookings = [...bookings]
    .sort(
      (a, b) =>
        new Date(b.created_at || b.check_in) -
        new Date(a.created_at || a.check_in)
    )
    .slice(0, 4);

  // Booking statistics
  const totalBookings = bookings.length;

  const now = new Date();

  const upcomingBookings = bookings.filter((booking) => {
    return (
      booking.status?.toLowerCase() === "confirmed" &&
      new Date(booking.check_in) >= now
    );
  }).length;

  const completedBookings = bookings.filter(
    (booking) =>
      booking.status?.toLowerCase() === "completed"
  ).length;

  // Confirmed + Completed bookings
  const successfulBookings = bookings.filter((booking) =>
    ["confirmed", "completed"].includes(
      booking.status?.toLowerCase()
    )
  ).length;

  const expiredBookings = bookings.filter(
    (booking) =>
      booking.status?.toLowerCase() === "expired"
  ).length;

  // Successful payments only
  const successfulPayments = payments.filter(
    (payment) =>
      payment.status?.toLowerCase() === "successful"
  );

  const totalPaid = successfulPayments.reduce(
    (total, payment) =>
      total +
      Number(
        payment.amount_paid ??
          payment.amount ??
          payment.total_amount ??
          0
      ),
    0
  );

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="customer-loading">
          Loading your dashboard...
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="customer-dashboard">

        {/* WELCOME SECTION */}
        <section className="customer-welcome">
          <div>
            <p className="customer-eyebrow">
              YOUR STAYEASE ACCOUNT
            </p>

            <h1>Welcome Back! 👋</h1>

            <p>
              Manage your bookings and keep track of your
              travel experiences.
            </p>
          </div>

          <Link to="/hotels" className="customer-explore-btn">
            Explore Hotels →
          </Link>
        </section>

        {error && (
          <div className="customer-error">
            {error}
          </div>
        )}

        {/* STATISTICS */}
        <section className="customer-stats">

          <article className="customer-stat-card">
            <span className="customer-stat-icon">▣</span>
            <p>Total Bookings</p>
            <h2>{totalBookings}</h2>
            <small>All booking records</small>
          </article>

          <article className="customer-stat-card">
            <span className="customer-stat-icon">◷</span>
            <p>Upcoming Bookings</p>
            <h2>{upcomingBookings}</h2>
            <small>Future confirmed stays</small>
          </article>

          <article className="customer-stat-card">
            <span className="customer-stat-icon">✓</span>
            <p>Completed Bookings</p>
            <h2>{completedBookings}</h2>
            <small>Successfully completed stays</small>
          </article>

          <article className="customer-stat-card">
            <span className="customer-stat-icon">★</span>
            <p>Confirmed & Completed</p>
            <h2>{successfulBookings}</h2>
            <small>Successful reservations</small>
          </article>

          <article className="customer-stat-card">
            <span className="customer-stat-icon">⌛</span>
            <p>Expired Bookings</p>
            <h2>{expiredBookings}</h2>
            <small>Bookings not paid in time</small>
          </article>

        </section>

        {/* QUICK LINKS */}
        <section className="customer-quick-links">
          <h2>Quick Access</h2>

          <div className="customer-quick-grid">

            <Link to="/my-bookings" className="customer-quick-card">
              <span>▣</span>
              <div>
                <h3>My Bookings</h3>
                <p>View and manage your reservations</p>
              </div>
              <strong>→</strong>
            </Link>

            <Link
              to="/my-payment-history"
              className="customer-quick-card"
            >
              <span>₹</span>
              <div>
                <h3>My Payments</h3>
                <p>Check your payment history</p>
              </div>
              <strong>→</strong>
            </Link>

            <Link to="/profile" className="customer-quick-card">
              <span>♙</span>
              <div>
                <h3>My Profile</h3>
                <p>View your account information</p>
              </div>
              <strong>→</strong>
            </Link>

            <Link to="/hotels" className="customer-quick-card">
              <span>⌂</span>
              <div>
                <h3>Explore Hotels</h3>
                <p>Find your next comfortable stay</p>
              </div>
              <strong>→</strong>
            </Link>

          </div>
        </section>

        {/* RECENT BOOKINGS */}
        <section className="customer-recent-section">

          <div className="customer-section-heading">
            <div>
              <p className="customer-eyebrow">YOUR ACTIVITY</p>
              <h2>Recent Bookings</h2>
            </div>

            <Link to="/my-bookings">
              View All →
            </Link>
          </div>

          {recentBookings.length === 0 ? (
            <div className="customer-empty">
              <span>🏨</span>
              <h3>No bookings yet</h3>
              <p>
                Your bookings will appear here once you make
                your first reservation.
              </p>

              <Link to="/hotels">
                Explore Hotels
              </Link>
            </div>
          ) : (
            <div className="customer-booking-list">

              {recentBookings.map((booking) => (
                <article
                  className="customer-booking-card"
                  key={booking.id}
                >
                  <div className="customer-booking-top">
                    <div>
                      <p className="customer-booking-id">
                        BOOKING #{booking.id}
                      </p>

                      <h3>
                        Room ID: {booking.room_id}
                      </h3>
                    </div>

                    <span
                      className={`customer-status status-${(
                        booking.status || "pending"
                      )
                        .toLowerCase()
                        .replaceAll(" ", "-")}`}
                    >
                      {titleCase(booking.status)}
                    </span>
                  </div>

                  <div className="customer-booking-details">

                    <div>
                      <span>Check-in</span>
                      <strong>
                        {formatDate(booking.check_in)}
                      </strong>
                    </div>

                    <div>
                      <span>Check-out</span>
                      <strong>
                        {formatDate(booking.check_out)}
                      </strong>
                    </div>

                    <div>
                      <span>Guests</span>
                      <strong>
                        {booking.guest_count ?? "—"}
                      </strong>
                    </div>

                    <div>
                      <span>Booking Type</span>
                      <strong>
                        {titleCase(booking.booking_type)}
                      </strong>
                    </div>

                    <div>
                      <span>Total Amount</span>
                      <strong>
                        {formatCurrency(booking.total_price)}
                      </strong>
                    </div>

                  </div>

                  <div className="customer-booking-footer">
                    <Link to={`/booking-details/${booking.id}`}>
                      View Booking Details →
                    </Link>
                  </div>

                </article>
              ))}

            </div>
          )}

        </section>

        {/* PAYMENT OVERVIEW */}
        <section className="customer-payment-overview">

          <div>
            <p className="customer-eyebrow">
              PAYMENT SUMMARY
            </p>

            <h2>My Payment Overview</h2>

            <p>
              Total amount successfully paid through StayEase.
            </p>
          </div>

          <div className="customer-payment-amount">
            <span>Total Paid</span>
            <h2>{formatCurrency(totalPaid)}</h2>
            <small>
              {successfulPayments.length} successful payments
            </small>

            <Link to="/my-payment-history">
              View Payment History →
            </Link>
          </div>

        </section>

        {/* FOOTER MESSAGE */}
        <section className="customer-footer-message">
          <h2>Ready for your next stay?</h2>
          <p>
            Discover comfortable hotels and make your next
            trip memorable with StayEase.
          </p>

          <Link to="/hotels">
            Book Your Next Stay →
          </Link>
        </section>

      </main>

      <Footer />
    </>
  );
}

export default CustomerDashboard;
