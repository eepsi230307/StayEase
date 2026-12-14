import { useState, useEffect } from "react";
import axios from "axios";
import { useParams, useLocation, useNavigate } from "react-router-dom";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

import "./Booking.css";

function Booking() {
  const { roomId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const room = location.state?.room;
  const hotel = location.state?.hotel;
  const bookingType = location.state?.bookingType || "overnight";
  const isHourly = bookingType === "hourly";

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [duration, setDuration] = useState("1");
  const [guestCount, setGuestCount] = useState("1");
  const [message, setMessage] = useState("");

  // Live availability status
  const [availability, setAvailability] = useState({
    status: "idle",
    message: "",
  });

  const capacity = Number(room?.capacity ?? 1);
  const maxExtraPersons = Number(room?.max_extra_persons ?? 0);

  const hourlyExtraBedsAllowed = Boolean(
    room?.hourly_extra_beds_available
  );

  const hourlyExtraBedPricing =
    room?.hourly_extra_bed_pricing || "free";

  const hourlyExtraBedPrice = Number(
    room?.hourly_extra_bed_price ?? 0
  );

  const overnightExtraBedsAllowed =
    room?.overnight_extra_beds_available !== false;

  const extraBedsAllowed = isHourly
    ? hourlyExtraBedsAllowed
    : overnightExtraBedsAllowed;

  const maxGuests =
    capacity + (extraBedsAllowed ? maxExtraPersons : 0);

  const guests = Number(guestCount);

  // Calculate additional beds from guests exceeding standard capacity.
  const extraBeds =
    extraBedsAllowed &&
    guests <= capacity + maxExtraPersons
      ? Math.max(0, guests - capacity)
      : 0;

  const hourlyExtraBeds = isHourly ? extraBeds : 0;

  const extraBedPrice = Number(room?.extra_bed_price ?? 0);

  const formatPrice = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatLocalDateTime = (date) => {
    const pad = (number) => String(number).padStart(2, "0");

    return (
      `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate()
      )}` +
      `T${pad(date.getHours())}:${pad(date.getMinutes())}`
    );
  };

  const getLocalToday = () => {
    const now = new Date();
    const pad = (value) => String(value).padStart(2, "0");

    return `${now.getFullYear()}-${pad(
      now.getMonth() + 1
    )}-${pad(now.getDate())}`;
  };

  const getTomorrow = (dateString) => {
    const date = new Date(`${dateString}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
      return getLocalToday();
    }

    date.setDate(date.getDate() + 1);

    const pad = (value) => String(value).padStart(2, "0");

    return `${date.getFullYear()}-${pad(
      date.getMonth() + 1
    )}-${pad(date.getDate())}`;
  };

  const localNow = formatLocalDateTime(new Date());

  const getHourlyCheckOut = () => {
    if (!checkIn || !duration) return "";

    const hours = Number(duration);

    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
      return "";
    }

    const start = new Date(checkIn);

    if (Number.isNaN(start.getTime())) return "";

    const end = new Date(
      start.getTime() + hours * 60 * 60 * 1000
    );

    return formatLocalDateTime(end);
  };

  // Calculate room availability whenever dates or times change.
  useEffect(() => {
    if (!room || !roomId) {
      setAvailability({ status: "idle", message: "" });
      return;
    }

    let checkInValue = "";
    let checkOutValue = "";

    if (isHourly) {
      if (!checkIn || !duration) {
        setAvailability({ status: "idle", message: "" });
        return;
      }

      const start = new Date(checkIn);
      const hours = Number(duration);

      if (
        Number.isNaN(start.getTime()) ||
        !Number.isFinite(hours) ||
        hours <= 0 ||
        hours > 24 ||
        start < new Date()
      ) {
        setAvailability({ status: "idle", message: "" });
        return;
      }

      checkInValue = checkIn;
      checkOutValue = getHourlyCheckOut();

      if (!checkOutValue) {
        setAvailability({ status: "idle", message: "" });
        return;
      }
    } else {
      if (!checkIn || !checkOut || checkOut <= checkIn) {
        setAvailability({ status: "idle", message: "" });
        return;
      }

      if (checkIn < getLocalToday()) {
        setAvailability({ status: "idle", message: "" });
        return;
      }

      checkInValue = `${checkIn}T00:00:00`;
      checkOutValue = `${checkOut}T00:00:00`;
    }

    const controller = new AbortController();

    setAvailability({
      status: "checking",
      message: "Checking room availability...",
    });

    // Small delay avoids sending a request for every quick input change.
    const timer = setTimeout(async () => {
      try {
        const token = localStorage.getItem("access_token");

        const response = await axios.get(
          (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000") + "/bookings/availability",
          {
            params: {
              room_id: roomId,
              booking_type: bookingType,
              check_in: checkInValue,
              check_out: checkOutValue,
            },
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        setAvailability({
          status: response.data.available
            ? "available"
            : "unavailable",
          message: response.data.message,
        });
      } catch (error) {
        if (
          error.code === "ERR_CANCELED" ||
          error.name === "CanceledError"
        ) {
          return;
        }

        console.error("Availability check failed:", error);

        setAvailability({
          status: "error",
          message:
            error.response?.data?.detail ||
            "Unable to check availability. Please try again.",
        });
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    room,
    roomId,
    bookingType,
    isHourly,
    checkIn,
    checkOut,
    duration,
  ]);

  const calculateNights = () => {
    if (!checkIn || !checkOut) return 0;

    const start = new Date(`${checkIn}T00:00:00`);
    const end = new Date(`${checkOut}T00:00:00`);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return 0;
    }

    return (end - start) / (1000 * 60 * 60 * 24);
  };

  const calculateTotalPrice = () => {
    if (!room) return 0;

    if (isHourly) {
      const hours = Number(duration || 0);
      const base = Number(room.hourly_price ?? 0) * hours;

      if (!hourlyExtraBeds) return base;

      if (hourlyExtraBedPricing === "per_hour") {
        return (
          base + hourlyExtraBeds * hourlyExtraBedPrice * hours
        );
      }

      if (hourlyExtraBedPricing === "flat") {
        return base + hourlyExtraBeds * hourlyExtraBedPrice;
      }

      return base;
    }

    const nights = calculateNights();

    return (
      Number(room.price ?? 0) * nights +
      extraBeds * extraBedPrice * nights
    );
  };

  const handleBooking = (event) => {
    event.preventDefault();
    setMessage("");

    if (!room) {
      setMessage(
        "Room details not found. Please select the room again."
      );
      return;
    }

    // Do not continue until the availability API confirms the room.
    if (availability.status !== "available") {
      setMessage(
        availability.status === "unavailable"
          ? "This room is not available for the selected dates. Please choose another date or time."
          : "Please wait until room availability is confirmed."
      );
      return;
    }

    // Validate the guest count.
    if (!Number.isInteger(guests) || guests < 1) {
      setMessage("Please enter a valid whole number of guests.");
      return;
    }

    if (guests > maxGuests) {
      setMessage(
        `This room allows a maximum of ${maxGuests} guests, including extra persons. Please reduce the guest count or choose another room.`
      );
      return;
    }

    const now = new Date();

    if (isHourly) {
      if (!checkIn) {
        setMessage("Please select a check-in date and time.");
        return;
      }

      const start = new Date(checkIn);
      const hours = Number(duration);

      if (Number.isNaN(start.getTime()) || start < now) {
        setMessage("Check-in date and time cannot be in the past.");
        return;
      }

      if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
        setMessage(
          "Duration must be greater than 0 and at most 24 hours."
        );
        return;
      }

      if (Number(room.hourly_price ?? 0) <= 0) {
        setMessage("Hourly pricing is not configured for this room.");
        return;
      }

      if (guests > capacity && !hourlyExtraBedsAllowed) {
        setMessage(
          `This room accommodates ${capacity} guests for hourly stays. Extra beds are not offered.`
        );
        return;
      }

      if (
        guests > capacity &&
        guests - capacity > maxExtraPersons
      ) {
        setMessage(
          `Only ${maxExtraPersons} additional guest(s) are allowed for this room.`
        );
        return;
      }

      const hourlyCheckOut = getHourlyCheckOut();

      if (!hourlyCheckOut) {
        setMessage("Please check your start time and duration.");
        return;
      }

      navigate("/payment", {
        state: {
          roomId,
          room,
          hotel,
          bookingType: "hourly",
          checkIn,
          checkOut: hourlyCheckOut,
          duration: hours,
          guestCount: guests,
          extraBeds: hourlyExtraBeds,
          totalPrice: calculateTotalPrice(),
        },
      });

      return;
    }

    // Overnight booking validation.
    if (!checkIn || !checkOut) {
      setMessage("Please select check-in and check-out dates.");
      return;
    }

    if (checkIn < getLocalToday()) {
      setMessage("Check-in date cannot be in the past.");
      return;
    }

    if (checkOut <= checkIn) {
      setMessage("Check-out date must be after check-in date.");
      return;
    }

    if (guests > capacity && !overnightExtraBedsAllowed) {
      setMessage(
        "Extra beds are not offered for overnight stays in this room."
      );
      return;
    }

    if (
      guests > capacity &&
      guests - capacity > maxExtraPersons
    ) {
      setMessage(
        `Only ${maxExtraPersons} additional guest(s) are allowed for this room.`
      );
      return;
    }

    if (Number(room.price ?? 0) <= 0) {
      setMessage("Overnight pricing is not configured for this room.");
      return;
    }

    navigate("/payment", {
      state: {
        roomId,
        room,
        hotel,
        bookingType: "overnight",
        checkIn,
        checkOut,
        guestCount: guests,
        extraBeds,
        totalPrice: calculateTotalPrice(),
      },
    });
  };

  const totalPrice = calculateTotalPrice();
  const nights = calculateNights();

  return (
    <>
      <Navbar />

      <main className="booking-page">
        <section className="booking-page-hero">
          <div className="booking-page-hero-inner">
            <p className="booking-eyebrow">
              <span>✦</span> YOUR STAY STARTS HERE
            </p>

            <h1>
              Book Your <span>Stay</span>
            </h1>

            <p>
              A few details are all it takes to plan your next
              comfortable stay with StayEase.
            </p>
          </div>

          <div className="booking-hero-decoration" />
        </section>

        <div className="booking-layout">
          {!room ? (
            <section className="booking-unavailable">
              <div className="booking-unavailable-icon">!</div>
              <h2>Room details unavailable</h2>
              <p>
                Please return to the hotel page and select your room
                again before continuing.
              </p>

              <button
                type="button"
                className="booking-primary-btn"
                onClick={() => navigate("/hotels")}
              >
                Explore Hotels
              </button>
            </section>
          ) : (
            <>
              <aside className="booking-summary-panel">
                <div className="booking-summary-heading">
                  <p className="booking-summary-kicker">
                    YOUR SELECTION
                  </p>
                  <h2>Reservation Summary</h2>
                </div>

                <div className="booking-property">
                  <div className="booking-property-mark">✦</div>
                  <div>
                    <p className="booking-property-label">HOTEL</p>
                    <h3>{hotel?.name || "Selected Hotel"}</h3>

                    {hotel?.location && (
                      <p className="booking-property-location">
                        <span>⌖</span> {hotel.location}
                      </p>
                    )}
                  </div>
                </div>

                <div className="booking-room-summary">
                  <p className="booking-property-label">
                    YOUR ACCOMMODATION
                  </p>

                  <h3>Room {room.room_number}</h3>
                  <p>{room.room_type || "Room"}</p>

                  <div className="booking-room-facts">
                    <span>
                      <strong>{capacity}</strong> standard guests
                    </span>
                    <span>
                      <strong>{maxGuests}</strong> maximum guests
                    </span>
                  </div>
                </div>

                <div className="booking-summary-type">
                  <span className="booking-summary-type-icon">
                    {isHourly ? "◷" : "✦"}
                  </span>

                  <div>
                    <strong>
                      {isHourly ? "Hourly Stay" : "Overnight Stay"}
                    </strong>
                    <p>
                      {isHourly
                        ? "Flexible short stay"
                        : "Comfort for the night"}
                    </p>
                  </div>
                </div>

                <div className="booking-price-breakdown">
                  <p className="booking-property-label">
                    PRICE SUMMARY
                  </p>

                  <div className="booking-price-row">
                    <span>
                      {isHourly ? "Hourly rate" : "Price per night"}
                    </span>
                    <strong>
                      ₹
                      {formatPrice(
                        isHourly ? room.hourly_price : room.price
                      )}
                    </strong>
                  </div>

                  {isHourly ? (
                    <>
                      <div className="booking-price-row">
                        <span>Duration</span>
                        <strong>{duration || 0} hour(s)</strong>
                      </div>

                      {hourlyExtraBeds > 0 && (
                        <div className="booking-price-row">
                          <span>
                            Extra guest charges ({hourlyExtraBeds})
                          </span>
                          <strong>
                            {hourlyExtraBedPricing === "free"
                              ? "Free"
                              : `₹${formatPrice(
                                  hourlyExtraBedPricing === "per_hour"
                                    ? hourlyExtraBedPrice *
                                        hourlyExtraBeds *
                                        Number(duration || 0)
                                    : hourlyExtraBedPrice *
                                        hourlyExtraBeds
                                )}`}
                          </strong>
                        </div>
                      )}

                      <div className="booking-price-row">
                        <span>Estimated check-out</span>
                        <strong className="booking-checkout-summary">
                          {getHourlyCheckOut()
                            ? new Date(
                                getHourlyCheckOut()
                              ).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Select start time"}
                        </strong>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="booking-price-row">
                        <span>Number of nights</span>
                        <strong>{nights}</strong>
                      </div>

                      {extraBeds > 0 && (
                        <div className="booking-price-row">
                          <span>
                            Extra-bed charges ({extraBeds} extra bed(s))
                          </span>
                          <strong>
                            ₹{formatPrice(extraBedPrice)} × {extraBeds} ×{" "}
                            {nights} night(s)
                          </strong>
                        </div>
                      )}
                    </>
                  )}

                  <div className="booking-price-total">
                    <div>
                      <span>Estimated total</span>
                      <p>Final booking amount</p>
                    </div>
                    <strong>₹{formatPrice(totalPrice)}</strong>
                  </div>
                </div>

                <p className="booking-summary-note">
                  <span>✓</span>
                  Review your stay details before continuing.
                </p>
              </aside>

              <section className="booking-form-panel">
                <div className="booking-form-heading">
                  <p className="booking-summary-kicker">
                    COMPLETE YOUR RESERVATION
                  </p>
                  <h2>Stay Details</h2>
                  <p>
                    Enter your guest count and choose your preferred
                    dates and times.
                  </p>
                </div>

                <form className="booking-form" onSubmit={handleBooking}>
                  <div className="booking-form-section-title">
                    <span>01</span>
                    <h3>Guests</h3>
                  </div>

                  <label htmlFor="guest-count">
                    Number of Guests
                  </label>

                  <input
                    id="guest-count"
                    type="number"
                    min="1"
                    max={maxGuests}
                    step="1"
                    value={guestCount}
                    onChange={(event) => {
                      setGuestCount(event.target.value);
                      setMessage("");
                    }}
                    required
                  />

                  <small>
                    This room accommodates {capacity} guest(s) normally,
                    with up to{" "}
                    {extraBedsAllowed ? maxExtraPersons : 0} additional
                    guest(s) allowed.
                    {guests > maxGuests
                      ? " Guest limit exceeded. Please reduce the guest count to continue."
                      : extraBeds > 0
                        ? ` ${extraBeds} extra bed(s) will be charged according to the hotel's policy.`
                        : ""}
                  </small>

                  {isHourly && hourlyExtraBedsAllowed && (
                    <div className="booking-policy-note">
                      <span>✦</span>
                      Hourly extra beds:{" "}
                      {hourlyExtraBedPricing === "free"
                        ? "Free"
                        : hourlyExtraBedPricing === "per_hour"
                          ? `₹${formatPrice(
                              hourlyExtraBedPrice
                            )} per extra guest, per hour`
                          : `₹${formatPrice(
                              hourlyExtraBedPrice
                            )} per extra guest, one-time`}
                    </div>
                  )}

                  {!isHourly && !overnightExtraBedsAllowed && (
                    <div className="booking-policy-note">
                      <span>i</span>
                      Extra beds are not available for overnight stays
                      in this room.
                    </div>
                  )}

                  <div className="booking-form-divider" />

                  <div className="booking-form-section-title">
                    <span>02</span>
                    <h3>
                      {isHourly ? "Time & Duration" : "Stay Dates"}
                    </h3>
                  </div>

                  {isHourly ? (
                    <>
                      <label htmlFor="hourly-checkin">
                        Check-in Date and Time
                      </label>

                      <input
                        id="hourly-checkin"
                        type="datetime-local"
                        min={localNow}
                        value={checkIn}
                        onChange={(event) => {
                          setCheckIn(event.target.value);
                          setMessage("");
                        }}
                        required
                      />

                      <label htmlFor="hourly-duration">
                        Duration (hours)
                      </label>

                      <input
                        id="hourly-duration"
                        type="number"
                        min="0.01"
                        max="24"
                        step="any"
                        value={duration}
                        onChange={(event) => {
                          setDuration(event.target.value);
                          setMessage("");
                        }}
                        required
                      />

                      <small>
                        Fractional durations such as 2.5 hours are
                        supported. Maximum duration: 24 hours.
                      </small>

                      <div className="booking-checkout-preview">
                        <span>Estimated check-out</span>
                        <strong>
                          {getHourlyCheckOut()
                            ? new Date(
                                getHourlyCheckOut()
                              ).toLocaleString("en-IN", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })
                            : "Choose a start time and duration"}
                        </strong>
                      </div>
                    </>
                  ) : (
                    <>
                      <label htmlFor="overnight-checkin">
                        Check-in Date
                      </label>

                      <input
                        id="overnight-checkin"
                        type="date"
                        min={getLocalToday()}
                        value={checkIn}
                        onChange={(event) => {
                          const value = event.target.value;
                          setCheckIn(value);

                          if (checkOut && value >= checkOut) {
                            setCheckOut("");
                          }

                          setMessage("");
                        }}
                        required
                      />

                      <label htmlFor="overnight-checkout">
                        Check-out Date
                      </label>

                      <input
                        id="overnight-checkout"
                        type="date"
                        min={
                          checkIn
                            ? getTomorrow(checkIn)
                            : getTomorrow(getLocalToday())
                        }
                        value={checkOut}
                        onChange={(event) => {
                          setCheckOut(event.target.value);
                          setMessage("");
                        }}
                        required
                      />

                      <div className="booking-checkout-preview">
                        <span>Number of nights</span>
                        <strong>{nights}</strong>
                      </div>
                    </>
                  )}

                  {/* Live availability message */}
                  {availability.message && (
                    <div
                      className={`booking-availability ${availability.status}`}
                      role="status"
                    >
                      {availability.status === "checking" && "⏳ "}
                      {availability.status === "available" && "✓ "}
                      {availability.status === "unavailable" && "✕ "}
                      {availability.status === "error" && "⚠ "}
                      {availability.message}
                    </div>
                  )}

                  {message && (
                    <p className="error-message" role="alert">
                      <span>!</span>
                      {message}
                    </p>
                  )}

                  <div className="booking-form-submit">
                    <div>
                      <span>Estimated total</span>
                      <strong>₹{formatPrice(totalPrice)}</strong>
                    </div>

                    <button
                      type="submit"
                      className="booking-submit-btn"
                      disabled={
                        !room || availability.status !== "available"
                      }
                    >
                      Continue to Payment <span>→</span>
                    </button>
                  </div>

                  <p className="booking-secure-note">
                    <span>✦</span>
                    Please verify your booking details before proceeding.
                  </p>
                </form>
              </section>
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default Booking;