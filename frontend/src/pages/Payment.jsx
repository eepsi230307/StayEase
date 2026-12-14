import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

import "./Payment.css";

function Payment() {
  const location = useLocation();
  const navigate = useNavigate();

  const bookingDetails = location.state;

  const [message, setMessage] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const bookingType = bookingDetails?.bookingType || "overnight";
  const guestCount = Number(bookingDetails?.guestCount ?? 1);
  const extraBeds = Number(bookingDetails?.extraBeds ?? 0);

  const room = bookingDetails?.room;
  const hotel = bookingDetails?.hotel;

  const capacity = Number(room?.capacity ?? 1);
  const maxExtraPersons = Number(room?.max_extra_persons ?? 0);

  const extraBedsAllowed =
    bookingType === "hourly"
      ? Boolean(room?.hourly_extra_beds_available)
      : room?.overnight_extra_beds_available !== false;

  const maxGuests =
    capacity + (extraBedsAllowed ? maxExtraPersons : 0);

  const formatDateTime = (value) => {
    if (!value) return "N/A";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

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

  const handlePayment = async () => {
    if (isProcessing) return;

    setMessage("");

    // Validate the booking information before submitting.
    if (!bookingDetails?.roomId || !room) {
      setMessage(
        "Room details are missing. Please select a room again."
      );
      return;
    }

    if (
      !Number.isInteger(guestCount) ||
      guestCount < 1
    ) {
      setMessage("Please enter a valid number of guests.");
      return;
    }

    if (guestCount > maxGuests) {
      setMessage(
        `This room allows a maximum of ${maxGuests} guests, including extra persons. Please return to the Booking page and correct the guest count.`
      );
      return;
    }

    const expectedExtraBeds = extraBedsAllowed
      ? Math.max(0, guestCount - capacity)
      : 0;

    if (
      !Number.isInteger(extraBeds) ||
      extraBeds !== expectedExtraBeds
    ) {
      setMessage(
        "The extra-bed details are invalid. Please return to the Booking page and try again."
      );
      return;
    }

    if (!bookingDetails.checkIn || !bookingDetails.checkOut) {
      setMessage("Your check-in or check-out details are missing.");
      return;
    }

    if (bookingType !== "hourly" && bookingType !== "overnight") {
      setMessage("Invalid booking type. Please select your room again.");
      return;
    }

    if (
      bookingType === "overnight" &&
      bookingDetails.checkOut <= bookingDetails.checkIn
    ) {
      setMessage("Check-out must be after check-in.");
      return;
    }

    if (bookingType === "hourly") {
      const duration = Number(bookingDetails.duration);

      if (
        !Number.isFinite(duration) ||
        duration <= 0 ||
        duration > 24
      ) {
        setMessage("Hourly duration must be greater than 0 and at most 24 hours.");
        return;
      }
    }

    const token = localStorage.getItem("access_token");

    if (!token) {
      navigate("/login", {
        state: { from: location.pathname },
      });
      return;
    }

    setIsProcessing(true);

    try {
      const payload = {
        room_id: Number(bookingDetails.roomId),
        booking_type: bookingType,
        check_in: bookingDetails.checkIn,
        check_out: bookingDetails.checkOut,
        guest_count: guestCount,
      };

      if (bookingType === "hourly") {
        payload.duration_hours = Number(bookingDetails.duration);
      }

      // The backend must validate guest limits, availability,
      // extra-bed charges and the final price independently.
      const response = await axios.post(
        (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000") + "/bookings/",
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.data?.id) {
        throw new Error(
          "The server did not return a booking ID. Please check My Bookings before trying again."
        );
      }

      // Go directly to confirmation after the server creates the booking.
      navigate(`/booking-confirmation/${response.data.id}`, {
        replace: true,
      });
    } catch (error) {
      const detail = error.response?.data?.detail;

      setMessage(
        typeof detail === "string"
          ? detail
          : error.message ||
              "Unable to confirm your booking. Please try again."
      );

      setIsProcessing(false);
    }
  };

  if (!bookingDetails || !bookingDetails.roomId || !room) {
    return (
      <>
        <Navbar />

        <main className="payment-page">
          <section className="payment-empty-card">
            <div className="payment-empty-icon">✦</div>
            <h1>No Booking Details Found</h1>
            <p>
              Please select a room and complete your booking details
              before continuing.
            </p>

            <button
              type="button"
              className="payment-primary-btn"
              onClick={() => navigate("/hotels")}
            >
              Explore Hotels
            </button>
          </section>
        </main>

        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="payment-page">
        <section className="payment-heading">
          <span className="payment-eyebrow">
            STAYEASE · YOUR NEXT STAY
          </span>

          <h1>Review Your Booking</h1>

          <p>
            Check your reservation details before confirming.
          </p>

          <div className="payment-heading-line" />
        </section>

        <div className="payment-layout">
          <section className="payment-card">
            <div className="payment-card-heading">
              <div>
                <span className="payment-section-label">
                  RESERVATION DETAILS
                </span>
                <h2>Booking Summary</h2>
              </div>

              <span className="payment-booking-icon">✦</span>
            </div>

            <div className="payment-hotel-banner">
              <div className="payment-hotel-symbol">⌂</div>

              <div>
                <span className="payment-muted-label">
                  YOUR PROPERTY
                </span>

                <h3>{hotel?.name || "Selected Hotel"}</h3>

                {hotel?.location && <p>{hotel.location}</p>}
              </div>
            </div>

            <div className="payment-detail-list">
              <div className="payment-detail-row">
                <span>Room Number</span>
                <strong>{room.room_number ?? "N/A"}</strong>
              </div>

              <div className="payment-detail-row">
                <span>Room Type</span>
                <strong>{room.room_type || "N/A"}</strong>
              </div>

              <div className="payment-detail-row">
                <span>Booking Type</span>
                <strong>
                  {bookingType === "hourly"
                    ? "Hourly Stay"
                    : "Overnight Stay"}
                </strong>
              </div>

              <div className="payment-detail-row">
                <span>Number of Guests</span>
                <strong>
                  {guestCount} {guestCount === 1 ? "Guest" : "Guests"}
                </strong>
              </div>

              <div className="payment-detail-row">
                <span>Standard Room Capacity</span>
                <strong>{capacity} guests</strong>
              </div>

              {bookingType === "hourly" ? (
                <>
                  <div className="payment-detail-row">
                    <span>Hourly Rate</span>
                    <strong>
                      ₹{formatPrice(room.hourly_price)} / hour
                    </strong>
                  </div>

                  <div className="payment-detail-row">
                    <span>Duration</span>
                    <strong>
                      {bookingDetails.duration} hour(s)
                    </strong>
                  </div>

                  {extraBeds > 0 && (
                    <div className="payment-detail-row">
                      <span>Extra Beds</span>
                      <strong>{extraBeds}</strong>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="payment-detail-row">
                    <span>Nightly Rate</span>
                    <strong>
                      ₹{formatPrice(room.price)} / night
                    </strong>
                  </div>

                  {extraBeds > 0 && (
                    <div className="payment-detail-row">
                      <span>Extra Beds</span>
                      <strong>{extraBeds}</strong>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="payment-date-grid">
              <div className="payment-date-box">
                <span>CHECK-IN</span>
                <strong>
                  {formatDateTime(bookingDetails.checkIn)}
                </strong>
              </div>

              <div className="payment-date-box">
                <span>CHECK-OUT</span>
                <strong>
                  {formatDateTime(bookingDetails.checkOut)}
                </strong>
              </div>
            </div>

            <div className="payment-total">
              <div>
                <span>Estimated Booking Amount</span>
                <p>The server determines the final booking price.</p>
              </div>

              <strong>
                ₹{formatPrice(bookingDetails.totalPrice)}
              </strong>
            </div>

            <button
              type="button"
              className="payment-primary-btn"
              onClick={handlePayment}
              disabled={isProcessing}
            >
              {isProcessing
                ? "Confirming Your Booking..."
                : "Confirm Booking"}

              {!isProcessing && <span> →</span>}
            </button>

            {message && (
              <div
                className="payment-message payment-message-error"
                role="alert"
              >
                {message}
              </div>
            )}

            <p className="payment-disclaimer">
              This action confirms your reservation. Online payment
              processing is not integrated yet.
            </p>
          </section>

          <aside className="payment-side-panel">
            <div className="payment-side-decoration">✦</div>

            <span className="payment-section-label">
              THE STAYEASE PROMISE
            </span>

            <h2>A stay worth looking forward to.</h2>

            <p>
              Your comfort matters. Review your details carefully
              and confirm when everything looks right.
            </p>

            <div className="payment-benefit">
              <span>01</span>
              <div>
                <strong>Clear Booking Details</strong>
                <p>Your room and stay information in one place.</p>
              </div>
            </div>

            <div className="payment-benefit">
              <span>02</span>
              <div>
                <strong>Secure Account Access</strong>
                <p>Your reservation is linked to your account.</p>
              </div>
            </div>

            <div className="payment-benefit">
              <span>03</span>
              <div>
                <strong>Reservation Confirmation</strong>
                <p>View your booking after it is confirmed.</p>
              </div>
            </div>

            <div className="payment-side-footer">
              <span>STAY COMFORTABLE.</span>
              <span>STAY WITH STAYEASE. ✦</span>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default Payment;