import type { Session } from "@/types";

export const SESSIONS: Session[] = [
  {
    id: "s1",
    device: "MacBook Pro 16″",
    browser: "Chrome 129 · macOS",
    location: "Bengaluru, IN",
    ip: "103.42.18.7",
    lastActive: "Active now",
    current: true,
  },
  {
    id: "s2",
    device: "iPhone 15 Pro",
    browser: "Safari · iOS 18",
    location: "Bengaluru, IN",
    ip: "103.42.18.9",
    lastActive: "2 hours ago",
    current: false,
  },
  {
    id: "s3",
    device: "Windows Desktop",
    browser: "Edge 129 · Windows 11",
    location: "Hyderabad, IN",
    ip: "49.36.220.14",
    lastActive: "Yesterday, 6:42 PM",
    current: false,
  },
  {
    id: "s4",
    device: "iPad Air",
    browser: "Safari · iPadOS 18",
    location: "Pune, IN",
    ip: "157.32.11.203",
    lastActive: "3 days ago",
    current: false,
  },
];
