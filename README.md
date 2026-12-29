# Health Tracker Frontend

A comprehensive personal health and fitness dashboard built with React 19, Material UI v7, and Recharts. This application allows users to track their workouts, body measurements, sleep patterns, and progress photos in one centralized place.

## 🚀 Features

- **Workout Tracking**: Create custom workout plans, log sessions with RPE tracking, receive intelligent weight suggestions, track Personal Records (PRs), and visualize muscle volume distribution.
- **Exercise Library**: Explore a vast library of exercises with an interactive **Body Map Explorer** to filter by muscle group.
- **Body Measurements**: Track weight and various body measurements over time with interactive charts and trendline analysis.
- **Progress Photos**: Manage and compare your fitness progress pictures with secure **Cloudinary** integration.
- **Sleep Analysis**: Monitor your sleep duration and quality, featuring **Google Fit synchronization** for automated data entry.
- **Dark/Light Mode**: Toggle between light and dark themes for a comfortable viewing experience.
- **Google Authentication**: Secure sign-in using Google OAuth.

## 🛠️ Tech Stack

- **Frontend**: [React 19](https://reactjs.org/)
- **UI Components**: [Material UI (MUI) v7](https://mui.com/)
- **Data Visualization**: [Recharts](https://recharts.org/)
- **API Client**: [Axios](https://axios-http.com/)
- **Build Tool**: [Vite](https://vite.dev/)
- **Testing**: [Vitest](https://vitest.dev/) & [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)

## 🏁 Getting Started

### Prerequisites

- Node.js (v22.22 or higher)
- npm or yarn

### Installation

1. **Clone the repository**:

   ```bash
   git clone https://github.com/your-username/health-tracker-frontend.git
   cd health-tracker-frontend
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Configure environment variables**:
   Create a `.env` file in the root directory and add your API URL:

   ```env
   REACT_APP_API_URL=http://localhost:5000
   ```

4. **Start the development server**:

   ```bash
   npm start
   ```

   The app will be available at `http://localhost:3000`.

## 🧪 Running Tests

To run the test suite in interactive mode:

```bash
npm test
```

To run tests in CI mode:

```bash
CI=true npm test
```

## 📦 Building for Production

To create an optimized production build:

```bash
npm run build
```

The build artifacts will be stored in the `build/` directory.

## 🤝 Contributing

Contributions are welcome! Please see our [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on how to get started.

## 📄 License

This project is licensed under the ISC License - see the [LICENSE](LICENSE) file for details.

## 🛡️ Security

If you discover a security vulnerability within this project, please follow the instructions in our [SECURITY.md](SECURITY.md).
