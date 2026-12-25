# Book Bridge – Connecting Readers, Sharing Knowledge

**Book Bridge** is a web-based book-sharing platform that connects book owners with readers, making knowledge more accessible and affordable through community-driven borrowing and lending.

## About the Project

Book Bridge aims to reduce the financial burden of purchasing books by allowing users to share unused books with others. Users can list books, explore available resources, request borrowings, and coordinate book handovers and returns through a single platform.

## Key Features

- User registration and authentication.
- Book listing and discovery.
- Search and category-based filtering.
- Book borrowing requests and management.
- 15-day and 30-day borrowing options.
- QR/OTP-based handover and return verification.
- User profiles and borrowing history.
- Ratings, reviews, and notifications.

## Technology Stack

- **Frontend:** React.js, JavaScript, Tailwind CSS
- **Backend:** Node.js, Express.js
- **Database:** MongoDB
- **Authentication:** Firebase Authentication
- **Additional Tools:** Git, GitHub, Cloudinary, Socket.IO

## Cover Image Storage

Book cover uploads are stored in Cloudinary. Configure `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend environment
(for local development, `server/.env`; for Render, the service's environment
settings). The returned Cloudinary URL is saved in each book's `coverImageUrl`.

Previously uploaded `/uploads/...` images must be uploaded again if their files
were lost from the backend's local filesystem.

## Book Recommendations

The `/for-you` page uses TensorFlow.js content-based similarity over book
category, title, author, description, condition, location, and security deposit.
Recommendations combine that similarity with recent views and actual borrowing
history; trending books use a rolling seven-day window. Anonymous browsing uses
a browser-local guest ID, and view events expire after 180 days.

The API is available at `/api/recommendations/for-you`,
`/api/recommendations/:bookId`, `/api/recommendations/trending`,
`/api/recommendations/recently-viewed`, and `/api/recommendations/track`.
The current app has no cart, wishlist, purchase, or rating flows, so those
signals are not fabricated or used by the recommender.

## Project Information

- **Project Name:** Book Bridge
- **Project Category:** EdTech / Social Impact
- **Team:** Genesis Labs
- **Location:** Tansen, Palpa, Nepal

## Vision

To build a connected community where knowledge is shared rather than limited by financial barriers.

**Don't Just Own Books. Share Knowledge.**

---

*Developed by Genesis Labs for a hackathon.*
