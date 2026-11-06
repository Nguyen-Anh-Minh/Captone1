/** GET /notifications (Core notifications, newest first, max 50). */
export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  /** In-app route to open (e.g. /applications, /student/cv, /employer/applicants?jobId=…). */
  link: string | null;
  readAt: string | null;
  createdAt: string;
}
