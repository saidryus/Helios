import axios from "axios";

// In production, use the deployed backend URL
// In development, the proxy in package.json handles it
if (process.env.REACT_APP_API_URL) {
  axios.defaults.baseURL = process.env.REACT_APP_API_URL;
}

export default axios;
