# StayEase – Full-Stack Hotel Booking & Management Platform

StayEase is a full-stack hotel booking and management platform that allows customers to explore hotels, check room availability, make reservations and manage their bookings.

The platform provides separate dashboards for customers, hotel administrators and platform administrators, with role-based access control to protect hotel operational data and customer information.

- **Live Demo:** https://stay-ease-pink.vercel.app/
- **Backend API:** https://stayease-backend-m0mi.onrender.com
- **API Documentation:** https://stayease-backend-m0mi.onrender.com/docs
**GitHub Repository:** https://github.com/eepsi230307/StayEase

---

## Key Features

### Customer
- User registration and login.
- Browse and search hotels.
- View hotel details and available rooms.
- Check room availability and pricing.
- Make room reservations.
- Complete simulated payments.
- View booking and payment history.
- Cancel bookings where supported.
- Submit reviews.
- Manage personal profile.

### Hotel Administrator
- Dedicated hotel administration dashboard.
- Manage hotel room listings.
- Add and update room information.
- Upload hotel and room images.
- View and manage bookings for their own hotel.
- Manage booking status.
- View hotel payment records and customer reviews.
- Manage hotel-specific operational information.

### Platform Administrator
- Manage customer and administrator accounts.
- Create and update public hotel listings.
- Archive and restore hotel listings.
- View archived hotels.
- Manage platform-level information.

### Additional Features
- JWT-based authentication.
- Role-based route protection.
- Automated booking expiry using APScheduler.
- Cloudinary image storage.
- Responsive frontend interface.
- PostgreSQL database integration.

---

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Routing | React Router |
| HTTP Client | Axios |
| Backend | Python, FastAPI |
| ORM | SQLAlchemy |
| Database | PostgreSQL |
| Authentication | JWT, Passlib, bcrypt |
| Background Scheduler | APScheduler |
| Image Storage | Cloudinary |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Database Hosting | Neon |

---

## Architecture

StayEase follows a frontend-backend architecture.

1. The React frontend provides the user interface and dashboards.
2. Axios communicates with the FastAPI backend through REST APIs.
3. FastAPI handles authentication, authorization, business logic and data processing.
4. SQLAlchemy communicates with the PostgreSQL database.
5. Cloudinary stores and serves uploaded hotel and room images.
6. APScheduler handles automated booking expiry tasks.

---

## User Roles and Access Control

StayEase implements three distinct roles.

| Role | Permissions |
|---|---|
| Customer | Manage personal profile, bookings, payments and reviews. |
| Hotel Admin | Manage rooms, bookings and operational information belonging to their own hotel. |
| Platform Admin | Manage users and public hotel listings, including archive and restore operations. |

### Privacy and Security Design

The platform follows role-based access restrictions:

- Customers can access only their own private booking and payment information.
- Hotel Administrators can manage only their assigned hotel's operational data.
- Platform Administrators can manage public hotel listings and user accounts but cannot access hotel rooms, bookings, payments or private hotel operational information.
- Hotel-specific operations are restricted to the relevant Hotel Administrator.

---

## Booking and Payment Workflow

1. Customers browse available hotels.
2. Customers select a hotel and room.
3. They provide check-in and check-out dates.
4. The backend processes the reservation.
5. Customers complete the simulated payment process.
6. Booking and payment information is stored in PostgreSQL.
7. Automated booking expiry is handled by APScheduler.

**Payment Note:** The current implementation uses simulated payment processing. It does not integrate a real payment gateway.

---

## Image Management

StayEase uses Cloudinary for hotel and room image storage.

- Images are uploaded through the backend.
- Cloudinary stores the uploaded images.
- Image URLs are used by the frontend to display hotel and room images.

---

## Project Structure

The repository is organized into separate frontend and backend applications.

```text
StayEase/
│
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── config.py
│   │   └── main.py
│   │
│   ├── requirements.txt
│   └── migrate_images_to_cloudinary.py
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── assets/
│   │   └── ...
│   ├── package.json
│   └── vite.config.js
│
└── README.md
```

---

## Local Installation and Setup

### Prerequisites

Install the following:

- Python
- Node.js and npm
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/eepsi230307/StayEase.git
cd StayEase
```

### 2. Backend Setup

Open a terminal in the project root.

```bash
cd backend
python -m venv venv
```

Activate the virtual environment.

**Windows:**

```powershell
venv\Scripts\activate
```

**Linux/macOS:**

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the backend directory.

Configure the following environment variables:

```env
APP_NAME=
VERSION=

DATABASE_URL=

SECRET_KEY=
ALGORITHM=
ACCESS_TOKEN_EXPIRE_MINUTES=

SMTP_HOST=
SMTP_PORT=
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=

FRONTEND_URL=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Use your own local database credentials, JWT configuration and Cloudinary credentials. Never commit actual secrets.

Start the backend:

```bash
uvicorn app.main:app --reload
```

Backend development server:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open another terminal.

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Vite will display the local development URL in the terminal.

### 4. Production Build

To check the frontend production build:

```bash
npm run build
```

---

## Deployment Architecture

StayEase is deployed using the following services:

| Service | Purpose |
|---|---|
| Vercel | React frontend hosting |
| Render | FastAPI backend hosting |
| Neon | PostgreSQL database hosting |
| Cloudinary | Image storage |

Production URLs:

- Frontend: https://stay-ease-pink.vercel.app/
- Backend: https://stayease-backend-m0mi.onrender.com
- Swagger API documentation: https://stayease-backend-m0mi.onrender.com/docs

---

## Current Limitations

- Payment processing is simulated; a real payment gateway has not been integrated.
- Forgot-password OTP email delivery is currently paused and requires email delivery configuration and testing.
- Render's free hosting instance may take time to respond after periods of inactivity.

---

## Future Enhancements

- Integrate a real payment gateway.
- Restore and improve email-based password recovery.
- Add booking notifications and email confirmations.
- Enhance hotel search and filtering.
- Add further analytics and reporting features.

---

## Author

**StayEase – Full-Stack Development Project**

Developed using React, Python, FastAPI and PostgreSQL.

GitHub: https://github.com/eepsi230307
