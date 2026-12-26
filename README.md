# 📚 Book Bridge
### Don't Just Own Books. Share Knowledge.

**A Community-Based Book Borrowing & Sharing Platform**

<p align="center">
  <strong>Team Genesis Lab</strong><br/>
  Tansen, Palpa, Nepal
</p>

---

## 🌱 1. Project Overview

Book Bridge is a community-driven book-sharing and borrowing platform that connects people who own books with readers who want to borrow them.

The platform aims to make books more accessible, reduce unnecessary book purchases, encourage resource reuse, and build a culture of knowledge sharing within local communities.

Instead of allowing useful books to remain unused on shelves, Book Bridge enables owners to list their books and allows borrowers to discover, request, and borrow them through a structured digital process.

> **Hackathon pitch:** Book Bridge turns unused books into shared community resources. It connects local owners and readers through discovery, borrowing requests, QR/OTP handover and return verification, and tools that keep both participants in sync.

**Project Category:** Education, Community Innovation & Social Impact

**Project Type:** Web-Based Community Book-Borrowing Platform

**Initial Target Community:** Tansen, Palpa, Nepal

---

## 🎯 2. Problem Statement

Access to educational and informational resources remains a challenge for many readers.

Several problems contribute to this:

- **Limited accessibility:** Readers may struggle to find the books they need within their local communities.
- **Affordability:** Purchasing every required book can be expensive, particularly for students.
- **Unused resources:** Many valuable books remain unused on personal bookshelves.
- **Lack of connectivity:** Book owners and interested readers often lack a centralized platform to connect.
- **Coordination difficulties:** Arranging borrowing periods, handovers, and returns can be inconvenient.
- **Trust and accountability:** Both parties need a clear way to track borrowing requests, handovers, and returns.

### Our Core Observation

A book that is unused on one person's shelf could become a valuable learning resource for someone else.

The problem is not always the absence of books. Sometimes, it is the absence of an organized way to share them.

---

## 💡 3. Our Solution

Book Bridge provides a centralized digital platform where community members can:

- Register as book owners, borrowers, or both.
- List books they are willing to share.
- Discover books through search and filters.
- Request books for a selected borrowing period.
- Approve or reject borrowing requests.
- Coordinate through direct messaging.
- Verify book handovers and returns using QR/OTP verification.
- Track borrowing activities through personalized dashboards.

Our goal is to transform individual book ownership into a shared community learning resource.

---

## 👥 4. Target Users

Book Bridge supports three participation possibilities.

### 📖 Book Owners
People who have books they are willing to share.

They can:
- Add and manage book listings.
- Upload book cover images.
- Set book condition, location, and borrowing duration.
- Set an optional security deposit.
- Accept or reject borrowing requests.
- Verify handovers and returns.

### 📚 Borrowers
People who want to access books without purchasing them.

They can:
- Explore available books.
- Search and filter books.
- View detailed book information.
- Request books for 15 or 30 days.
- Communicate with owners.
- Track active borrowing transactions.
- Request book returns.

### 🤝 Community Members
A user can act as both an owner and a borrower.

Someone can share one book while borrowing another, encouraging a two-way culture of knowledge exchange.

---

## ⚙️ 5. Key Features

### 5.1 Authentication and User Management
- User registration and login.
- Email and password-based authentication.
- Password hashing using `bcryptjs`.
- JWT-based authentication.
- Owner, borrower, and combined owner/borrower roles.
- Editable profile name, location, and bio.

### 5.2 Book Management
- Create, edit, and delete book listings.
- Book title, author, category, and description.
- Book condition and location.
- Borrowing duration and optional security deposit.
- Cover image uploads through Cloudinary.
- Availability management, protected while a book is reserved or borrowed.

### 5.3 Book Discovery
- Explore available books.
- Search by title, author, description, category, or location.
- Filter by category.
- Filter by location.
- Filter by book availability.
- View detailed book information.
- Sort by newest, title, deposit, or availability.

### 5.4 Borrowing Management
- Request books for 15 or 30 days.
- Add optional messages with requests.
- Owner approval or rejection.
- Track transaction statuses.
- Protect books from conflicting active reservations.
- Track handover, due dates, return requests, and completed transactions.
- Cancel eligible transactions and release reservations through the transaction workflow.

### 5.5 QR/OTP Transaction Verification
Book Bridge incorporates verification during book handover and return.

The verification system includes:
- A one-time QR token or six-digit OTP for each handover or return challenge.
- Single-use codes that expire after 15 minutes by default.
- HMAC-hashed verification values; plaintext codes are not stored in the database.
- Protection against repeated failed attempts (five attempts by default).
- Backend checks before changing transaction status or book availability.

The owner issues the handover challenge and the borrower verifies it. For a return, the borrower requests a new challenge and the owner verifies receipt. These checks help record the workflow; they do not guarantee physical safety.

### 5.6 User Dashboards
Separate dashboards help owners and borrowers manage their activities.

**Owner Dashboard**
- Incoming borrowing requests.
- Approved and rejected requests.
- Active borrowing transactions.
- Handover and return management.
- Transaction history.

**Borrower Dashboard**
- Borrowing requests.
- Active borrowed books.
- Due dates.
- Return requests.
- Transaction history.

### 5.7 Real-Time Communication
- Direct messaging between transaction participants.
- Real-time message updates using Socket.IO.
- Authenticated, participant-restricted conversations.

### 5.8 Notifications and Reminders
- In-app notifications.
- Borrowing and transaction activity updates.
- Due-soon, due-today, and overdue reminders for borrowers; overdue notifications also reach owners.
- Duplicate reminder protection so repeated scheduler runs do not create duplicate notices.

### 5.9 Personalized Book Recommendations

The signed-in **For You** page provides activity-informed book discovery using TensorFlow.js content similarity.

Similarity considers:

- Book category.
- Title and author.
- Description.
- Location.
- Book condition.
- Security deposit.

The recommendation system also uses the signed-in user's recent book views and borrowing history. It includes similar-book suggestions, recently viewed books, and trending books ranked using a rolling seven-day window of views and borrowing activity. Anonymous browsing can keep recently viewed history with a browser-local guest ID. Interaction history expires after 180 days.

Personalized recommendations are not fabricated for a user with no activity: the **For You** page prompts them to explore books first.

---

## 🔄 6. How Book Bridge Works

The platform follows a structured borrowing lifecycle.

```mermaid
flowchart TD
    A[User Registration / Login] --> B{Select Role}
    B --> C[Book Owner]
    B --> D[Borrower]

    C --> E[List a Book]
    E --> F[Book Becomes Discoverable]

    D --> G[Explore and Search Books]
    G --> F
    F --> H[View Book Details]
    H --> I[Request Book for 15 or 30 Days]

    I --> J[Owner Reviews Request]
    J --> K{Decision}

    K -->|Rejected| L[Request Rejected]
    K -->|Approved| M[Arrange Handover]

    M --> N[QR / OTP Verification]
    N --> O[Active Borrowing]

    O --> P[Return Request]
    P --> Q[Return Verification]
    Q --> R[Transaction Completed]
```

### Borrowing Lifecycle

1. An owner lists a book.
2. A borrower discovers the book.
3. The borrower submits a request.
4. The owner approves or rejects the request.
5. Both participants coordinate the handover.
6. Handover verification is completed.
7. The borrower uses the book during the agreed period.
8. The borrower initiates a return.
9. The owner confirms the return through verification.
10. The transaction is completed.

### Hackathon Demo Walkthrough

Use this short flow to demonstrate the implemented product:

1. Open **Explore Books** and demonstrate search and category, location, or availability filters.
2. Open a **Book Detail** page and request an available book for 15 or 30 days, optionally including a message.
3. Sign in as the owner, open the **Owner Dashboard**, and approve the request.
4. Open the transaction, issue the handover QR/OTP as the owner, then verify it as the borrower.
5. Show the active loan and due date in the **Borrower Dashboard**; optionally demonstrate participant-only messaging and notifications.
6. Request a return as the borrower, then have the owner verify receipt with the return QR/OTP to complete the transaction.

The demo follows the actual owner/borrower verification roles; QR/OTP challenges are not a payment or identity-verification service.

---

## 🔐 7. Security and Trust

Security and transaction accountability are important parts of Book Bridge.

| Security Mechanism | Purpose |
|---|---|
| bcryptjs | Protects user passwords through hashing |
| JWT | Authenticates signed-in users |
| Role-based access | Restricts functionality based on user roles |
| Backend validation | Validates requests and transaction operations |
| Reservation protection | Helps prevent conflicting active reservations |
| Hashed QR/OTP codes | Avoids storing verification codes in plain text |
| Single-use codes | Prevents reuse of verification codes |
| Expiring codes | Limits the validity period of verification codes |
| Participant restrictions | Restricts transaction messaging to authorized participants |

**Important:** QR/OTP verification supports platform transaction checks. It does not independently guarantee physical safety or eliminate all risks associated with peer-to-peer borrowing.

---

## 🧠 8. What Makes Book Bridge Different?

Book Bridge combines several capabilities into one community-oriented borrowing workflow.

| Capability | Value |
|---|---|
| Community-based sharing | Connects local book owners and readers |
| Structured borrowing | Provides an organized request and approval process |
| Transaction verification | Adds QR/OTP checks at handover and return |
| Real-time communication | Helps participants coordinate |
| Activity-based recommendations | Improves book discovery |
| Borrowing dashboards | Makes transaction tracking easier |
| Resource reuse | Encourages existing books to reach more readers |

Our focus is not selling books. It is making existing books more accessible through community participation.

---

## 🏗️ 9. Technology Stack

Book Bridge uses a modern full-stack JavaScript architecture.

### Frontend
- React.js
- JavaScript
- Tailwind CSS

### Backend
- Node.js
- Express.js
- REST API

### Database
- MongoDB
- Mongoose ODM

### Authentication and Security
- JSON Web Tokens (JWT)
- bcryptjs
- Zod request validation

### Real-Time Communication
- Socket.IO

### Recommendation System
- TensorFlow.js

### Image Storage
- Cloudinary

### Development Tools
- Git
- GitHub
- Visual Studio Code
- npm
- Node.js test runner

---

## 🏛️ 10. System Architecture

The application follows a client-server architecture.

```mermaid
flowchart TD
    A[Users / Web Browser]

    A --> B[React Frontend]
    B --> C[Node.js / Express Backend]

    C --> D[REST API]
    C --> E[Socket.IO]

    D --> F[Authentication]
    D --> G[Book Management]
    D --> H[Borrowing Management]
    D --> I[Notifications]
    D --> J[Transaction Verification]

    F --> K[MongoDB / Mongoose]
    G --> K
    H --> K
    I --> K
    J --> K
    E --> K

    C --> L[TensorFlow.js Recommendations]
    C --> M[Cloudinary Image Storage]
```

### Architecture Explanation

**Frontend:** Provides the interface through which owners and borrowers interact with the platform.

**Backend:** Handles application logic, authentication, book management, borrowing requests, transaction verification, and communication.

**Database:** MongoDB stores user information, book listings, borrowing transactions, and related application data.

**Real-Time Layer:** Socket.IO supports real-time messaging updates.

**Recommendation Layer:** TensorFlow.js supports content-based book similarity and activity-informed recommendations.

**Image Storage:** Cloudinary handles uploaded book cover images when the required credentials are configured.

---

## 📂 11. Project Structure

Complete tracked project tree (excluding generated dependencies, build output, and local uploads):

```text
HF_BookBridge/
├── .github/
│   └── workflows/
│       └── deploy.yml
├── .gitignore
├── README.md
├── package.json
├── package-lock.json
├── scripts/
│   └── dev.mjs
├── docs/
│   └── TRANSACTION_DESIGN.md
├── client/
│   ├── .env.production
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── components/
│       │   ├── BookCard.jsx
│       │   ├── BookFormModal.jsx
│       │   ├── Navbar.jsx
│       │   ├── QrCodeDisplay.jsx
│       │   ├── QrVerifyPanel.jsx
│       │   ├── StatusBadge.jsx
│       │   ├── TransactionCard.jsx
│       │   └── TransactionTimeline.jsx
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── lib/
│       │   ├── api.js
│       │   ├── format.js
│       │   └── socket.js
│       └── pages/
│           ├── AuthPage.jsx
│           ├── BookDetailPage.jsx
│           ├── BorrowerDashboardPage.jsx
│           ├── ExplorePage.jsx
│           ├── ForYouPage.jsx
│           ├── MessagesPage.jsx
│           ├── OwnerDashboardPage.jsx
│           └── TransactionDetailPage.jsx
└── server/
    ├── .env.example
    ├── package.json
    ├── public/
    │   └── covers/
    │       ├── algorithms.svg
    │       ├── avatar-owner.svg
    │       ├── avatar-student.svg
    │       ├── clean-code.svg
    │       ├── designing-data.svg
    │       └── pragmatic-dev.svg
    ├── src/
    │   ├── app.js
    │   ├── index.js
    │   ├── config/
    │   │   ├── cloudinary.js
    │   │   ├── db.js
    │   │   └── env.js
    │   ├── middleware/
    │   │   ├── auth.js
    │   │   └── upload.js
    │   ├── models/
    │   │   ├── Book.js
    │   │   ├── BorrowTransaction.js
    │   │   ├── Conversation.js
    │   │   ├── Message.js
    │   │   ├── Notification.js
    │   │   ├── RecommendationInteraction.js
    │   │   └── User.js
    │   ├── routes/
    │   │   ├── authRoutes.js
    │   │   ├── bookRoutes.js
    │   │   ├── conversationRoutes.js
    │   │   ├── notificationRoutes.js
    │   │   ├── recommendationRoutes.js
    │   │   └── transactionRoutes.js
    │   ├── seed/
    │   │   ├── seedCli.js
    │   │   └── seedDemo.js
    │   ├── services/
    │   │   ├── imageUploadService.js
    │   │   ├── notificationService.js
    │   │   ├── recommendationService.js
    │   │   ├── recommendationSimilarity.js
    │   │   ├── reminderService.js
    │   │   ├── transactionPresenter.js
    │   │   ├── transactionStateMachine.js
    │   │   └── verificationService.js
    │   └── utils/
    │       └── errors.js
    └── tests/
        ├── borrowing.test.js
        ├── chat.test.js
        ├── imageUpload.test.js
        ├── recommendationSimilarity.test.js
        └── recommendations.test.js
```

---

## 💻 12. Installation and Setup

Follow these steps to run Book Bridge locally.

### Prerequisites

- Node.js 22 (the version used by the deployment workflow)
- npm
- Git
- A MongoDB URI for persistent storage, or use the included in-memory MongoDB for local demos.
- Cloudinary credentials only if you want uploaded covers stored in Cloudinary.

### Step 1: Clone the Repository

```bash
git clone https://github.com/sajan-art/HF_BookBridge.git

cd HF_BookBridge
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Create the server environment file from the example:

```bash
cp server/.env.example server/.env
```

For a local demo, the example leaves `MONGODB_URI` blank, so the server starts an embedded MongoDB instance. Set `MONGODB_URI` to use a persistent database. Replace the development JWT and verification secrets with strong private values before deploying.

Cloudinary cover uploads require `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Configure `VITE_API_BASE_URL` for a separately deployed frontend; local Vite development uses the configured API proxy.

Never commit real passwords, API keys, database credentials, or authentication secrets to GitHub.

### Step 4: Start the Application

Use the root development command:

```bash
npm run dev
```

The development script starts the frontend and backend workspaces together. The frontend is typically available at `http://localhost:5173` and the API at `http://localhost:4000`.

Open the frontend URL printed in the terminal. The API health check is available at:

```text
http://localhost:4000/api/health
```

### Demo Accounts

When `AUTO_SEED_DEMO=true` (the default) and the database is empty, the server seeds local demo accounts and sample books:

| Role | Email | Password |
|---|---|---|
| Owner | `owner@bookbridge.demo` | `DemoOwner123!` |
| Borrower | `student@bookbridge.demo` | `DemoStudent123!` |

These credentials are for local demonstrations only. Change or disable demo seeding for any production deployment.

### Tests and Build

```bash
npm test
npm run build
```

`npm test` runs the server's Node.js test suite. `npm run build` builds the React client.

---

## 🚀 13. Deployment

Book Bridge uses a frontend/backend deployment architecture.

- **Frontend:** The GitHub Actions workflow builds and deploys the React application to GitHub Pages when changes are pushed to `main`.
- **Backend:** Node.js and Express server deployment.
- **Database:** MongoDB.
- **Image Storage:** Cloudinary.

The frontend and API are deployed separately. Deployment requires the correct environment variables and service credentials.

Cloudinary credentials must be configured for cover image uploads to work in the deployed environment.

For production deployment, configure the frontend API URL, backend CORS settings, database connection, and authentication secrets appropriately.

---

## 🌍 14. Expected Social Impact

Book Bridge aims to create a more accessible and collaborative learning environment.

### Intended Impact

- Improve access to books within local communities.
- Encourage reuse of existing educational resources.
- Reduce unnecessary book purchases where borrowing is suitable.
- Support students and independent learners.
- Encourage community participation and knowledge sharing.
- Promote a sustainable approach to educational resource utilization.

### Proposed Impact Measurement

We plan to evaluate the platform using measurable indicators:

| Proposed Metric | What It Measures |
|---|---|
| Books listed | Number of books made available |
| Borrowing requests | Community interest in sharing |
| Completed borrowings | Successful borrowing transactions |
| Successful returns | Return completion rate |
| Repeat participation | Continued community engagement |

These are proposed evaluation metrics, not currently measured project results.

---

## 🛣️ 15. Future Roadmap

The following are potential improvements beyond the currently implemented functionality.

- Expand the platform to additional communities and cities.
- Introduce stronger identity and community verification options.
- Improve recommendation relevance through further user feedback and testing.
- Improve accessibility and multilingual support.
- Develop more detailed analytics for owners and platform administrators.
- Explore community and institutional partnerships.
- Investigate sustainable operational and business models.
- Improve automated testing, monitoring, and production reliability.

Future features will be developed based on user feedback, feasibility, and community requirements.

---

## ⚠️ 16. Current Scope and Limitations

Book Bridge is currently focused on peer-to-peer book borrowing and sharing.

The following are not currently implemented:

- Online payment processing.
- Book purchasing or e-commerce checkout.
- Shopping carts.
- Wishlists.
- User ratings and reviews.
- Verified SMS delivery.

The optional security deposit is a listing/borrowing term, not an integrated payment transaction.

The project is an evolving platform, and its functionality may expand as development continues.

---

## 👨‍💻 17. Team Genesis Lab

Built with dedication by Team Genesis Lab.

| Team Member | GitHub |
|---|---|
| Sajan Kandel | [@sajan-art](https://github.com/sajan-art) |
| Anant Karki | [@anant455](https://github.com/anant455) |
| Saroj Pokharel | [@saroj-hue](https://github.com/saroj-hue) |

**Project Location:** Tansen, Palpa, Nepal

---

## 🏆 18. Hackathon Project

Book Bridge was developed as a collaborative hackathon project by Team Genesis Lab.

The project demonstrates our approach to identifying a real-world community problem, designing a practical digital solution, and implementing a full-stack platform that combines book discovery, borrowing management, transaction verification, real-time communication, and personalized recommendations.

We believe technology can help communities make better use of the resources they already have.

---

## ❤️ Our Vision

> "A book should never stop creating value just because its owner has finished reading it."

### Don't Just Own Books. Share Knowledge.

**Book Bridge — Connecting Books, Connecting People, Connecting Knowledge.**

---

*Developed by Team Genesis Lab | Tansen, Palpa, Nepal*