import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Clock3,
  Download,
  Globe,
  Lock,
  LogIn,
  Megaphone,
  MessageSquareWarning,
  Minus,
  PackageCheck,
  Plus,
  Printer,
  QrCode,
  Receipt,
  ShieldAlert,
  Sparkles,
  Star,
  User,
  UserPlus,
  Utensils,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { useFirebaseAuth } from "@/components/firebase-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BrandMark } from "@/features/marketing/brand";
import {
  checkFeedbackEligibility,
  computeComplaintSlaDeadline,
  evaluateLeaveRebateEligibility,
  FEEDBACK_TAGS,
  formatSlaRemaining,
  moderateFeedbackContent,
  normalizeComplaintPriorityAndEscalation,
} from "@/lib/domain/feedback-ops";
import {
  canModifyMealSelection,
  computeMonthlyMessBillPaise,
  formatISTDateKey,
  generateDynamicDiningPassToken,
  validateLeaveDateRange,
  type MealSlot,
} from "@/lib/domain/mess-ops";
import { fromPaise } from "@/lib/domain/money";
import type {
  AttendanceDoc,
  BookingDoc,
  CalendarEventDoc,
  ComplaintDoc,
  FeedbackDoc,
  InvoiceDoc,
  LeaveRequestDoc,
  MealSlotConfigDoc,
  MenuPlanDoc,
  NotificationDoc,
} from "@/lib/domain/workspace-types";
import { exportPaymentReceiptHTML, exportToPrintablePDF } from "@/lib/export-helpers";
import { foodFlowHead } from "@/lib/foodflow-route-head";
import { formatINR } from "@/lib/formatters";
import { formatFirebaseAuthError, getFirebaseAuth } from "@/lib/firebase";
import { compressImageFileToDataUrl } from "@/lib/image-compress";
import QRCode from "qrcode";
import { ThemeToggle } from "@/lib/theme";
import { PWAInstallButton } from "@/components/pwa-controls";
import {
  cancelPendingLeaveRequestAtomic,
  createSubDoc,
  recordOnlineUpiPaymentAtomic,
  subscribeSubcollection,
  updateSubDoc,
  upsertWorkspaceBooking,
  type AuditActor,
} from "@/lib/workspace-firestore";

export const Route = createFileRoute("/student")({
  head: () =>
    foodFlowHead(
      "Student Dining Portal | FoodFlow",
      "3-tap meal skip before IST cut-off, sick/late tiffin request, guest meal booking, rotating QR pass, and paise-accurate mess bill.",
    ),
  component: StudentPortalPage,
});

type Tab = "menu" | "pass" | "leave" | "bill" | "support";

interface MealMenuItem {
  slot: MealSlot;
  typeEn: string;
  typeHi: string;
  timing: string;
  cutoffLabel?: string | undefined;
  items: string[];
  calories?: string | undefined;
  plateCostPaise?: number | undefined;
  allergens?: string[] | undefined;
}

const SAMPLE_MEALS: MealMenuItem[] = [
  {
    slot: "breakfast",
    typeEn: "Breakfast",
    typeHi: "नाश्ता",
    timing: "07:30 - 09:30 IST",
    items: ["Aloo Paratha with Curd", "Poha with Roasted Peanuts", "Masala Chai / Fresh Milk"],
    calories: "450 kcal",
    plateCostPaise: 3500,
    allergens: ["Gluten", "Dairy"],
  },
  {
    slot: "lunch",
    typeEn: "Lunch",
    typeHi: "दोपहर का भोजन",
    timing: "12:30 - 14:30 IST",
    items: ["Paneer Butter Masala", "Dal Tadka", "Steamed Basmati Rice", "Tawa Roti & Raita"],
    calories: "720 kcal",
    plateCostPaise: 6200,
    allergens: ["Dairy"],
  },
  {
    slot: "snacks",
    typeEn: "Evening Snacks",
    typeHi: "शाम का नाश्ता",
    timing: "17:00 - 18:30 IST",
    items: ["Veg Samosa with Mint Chutney", "Ginger Cardamom Chai"],
    calories: "280 kcal",
    plateCostPaise: 2400,
    allergens: ["Gluten"],
  },
  {
    slot: "dinner",
    typeEn: "Dinner",
    typeHi: "रात्रि भोजन",
    timing: "20:00 - 22:00 IST",
    items: ["Rajma Masala", "Jeera Rice", "Phulka Roti", "Gulab Jamun (1 pc)"],
    calories: "680 kcal",
    plateCostPaise: 5800,
    allergens: ["Dairy"],
  },
];

const UI_COPY = {
  en: {
    brandSubSample: "Sample · Dining",
    tabs: { menu: "Menu", pass: "QR Pass", leave: "Leave", bill: "Bill", support: "Support" },
    today: "Today's Meals",
    tomorrow: "Tomorrow (IST)",
    skipMeal: "Skip Meal",
    skipped: "Skipped",
    scheduled: "Booked",
    locked: "Cut-off Passed",
    guestLabel: "Guest Meals",
    tiffinLabel: "Sick / Late Tiffin",
    rateMeal: "Rate Meal",
    qrBadge: "Active Digital Dining Pass",
    qrHint: "Hold this rotating QR code in front of the dining hall kiosk scanner.",
    leaveTitle: "Mess Leave & Rebate Request",
    submitLeave: "Submit Leave Request",
    billTitle: "Monthly Mess Bill",
    downloadBill: "Download Itemised Bill Summary",
    supportTitle: "Report Dining Issue / Complaint",
    submitComplaint: "Submit Ticket",
    feastTitle: "Upcoming Hostel Feasts & Events",
    feastRsvp: "RSVP for Feast",
    feastRsvped: "RSVP Confirmed",
  },
  hi: {
    brandSubSample: "सैंपल मेस",
    tabs: { menu: "मेनू", pass: "QR पास", leave: "छुट्टी", bill: "बिल", support: "शिकायत" },
    today: "आज का भोजन",
    tomorrow: "कल (IST)",
    skipMeal: "भोजन स्किप करें",
    skipped: "स्किप किया गया",
    scheduled: "बुक किया गया",
    locked: "समय सीमा समाप्त",
    guestLabel: "अतिथि भोजन",
    tiffinLabel: "टिफिन / बीमार ट्रे",
    rateMeal: "रेटिंग दें",
    qrBadge: "सक्रिय डिजिटल डाइनिंग पास",
    qrHint: "उपस्थिति दर्ज करने के लिए इस क्यूआर कोड को डाइनिंग हॉल स्कैनर के सामने रखें।",
    leaveTitle: "मेस अवकाश और छूट अनुरोध",
    submitLeave: "अवकाश अनुरोध भेजें",
    billTitle: "मासिक मेस बिल",
    downloadBill: "विस्तृत बिल सारांश डाउनलोड करें",
    supportTitle: "भोजन या स्वच्छता शिकायत दर्ज करें",
    submitComplaint: "शिकायत दर्ज करें",
    feastTitle: "आगामी विशेष भोज और कार्यक्रम",
    feastRsvp: "भोज के लिए RSVP करें",
    feastRsvped: "RSVP पुष्टि हुई",
  },
} as const;

function slotFromMealType(raw: string): MealSlot {
  const lower = raw.toLowerCase();
  if (lower.includes("break")) return "breakfast";
  if (lower.includes("snack")) return "snacks";
  if (lower.includes("din")) return "dinner";
  return "lunch";
}

function StudentPortalPage() {
  const {
    user,
    activeWorkspace,
    activeMember,
    language,
    setLanguage,
    signInWithGoogle,
    markWriteRecorded,
  } = useFirebaseAuth();

  const [activeTab, setActiveTab] = useState<Tab>("menu");
  const [menuDay, setMenuDay] = useState<"today" | "tomorrow">("today");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [liveMenus, setLiveMenus] = useState<MenuPlanDoc[]>([]);
  const [mealSlots, setMealSlots] = useState<MealSlotConfigDoc[]>([]);
  const [liveBookings, setLiveBookings] = useState<BookingDoc[]>([]);
  const [liveLeaves, setLiveLeaves] = useState<LeaveRequestDoc[]>([]);
  const [liveInvoices, setLiveInvoices] = useState<InvoiceDoc[]>([]);
  const [liveAttendance, setLiveAttendance] = useState<AttendanceDoc[]>([]);
  const [liveFeedback, setLiveFeedback] = useState<FeedbackDoc[]>([]);
  const [liveComplaints, setLiveComplaints] = useState<ComplaintDoc[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<NotificationDoc[]>([]);
  const [liveEvents, setLiveEvents] = useState<CalendarEventDoc[]>([]);

  const [sampleSelections, setSampleSelections] = useState<
    Record<string, { status: "booked" | "skipped"; guestCount: number; tiffinRequested: boolean }>
  >({});
  const [sampleLeaves, setSampleLeaves] = useState<number>(0);
  const [sampleCheckIns, setSampleCheckIns] = useState<Record<string, string>>({});
  const [sampleFeedback, setSampleFeedback] = useState<FeedbackDoc[]>([]);
  const [sampleComplaints, setSampleComplaints] = useState<ComplaintDoc[]>([]);
  const [sampleEventRsvps, setSampleEventRsvps] = useState<string[]>([]);
  const [dismissedBroadcastId, setDismissedBroadcastId] = useState<string | null>(null);

  // Rating State
  const [ratingMeal, setRatingMeal] = useState<MealSlot | null>(null);
  const [selectedStars, setSelectedStars] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(["taste"]);
  const [ratedDish, setRatedDish] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [savingFeedback, setSavingFeedback] = useState(false);

  // Leave State
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [savingLeave, setSavingLeave] = useState(false);

  // Support / Complaint State
  const [compCategory, setCompCategory] = useState("Hygiene");
  const [compPriority, setCompPriority] = useState<ComplaintDoc["priority"]>("medium");
  const [compSubject, setCompSubject] = useState("");
  const [compDescription, setCompDescription] = useState("");
  const [compPhotoDataUrl, setCompPhotoDataUrl] = useState<string | undefined>(undefined);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [savingComplaint, setSavingComplaint] = useState(false);

  // Test-mode UPI payment state
  const [upiVpa, setUpiVpa] = useState("success@razorpay");
  const [upiBusy, setUpiBusy] = useState(false);
  const [upiOutcome, setUpiOutcome] = useState<{
    status: "captured" | "pending" | "failed";
    orderId: string;
    paymentId?: string;
    receiptNo?: string;
    amountRupees: number;
    monthKey: string;
    message: string;
  } | null>(null);

  const isLiveWorkspace = Boolean(user?.uid && user.emailVerified && activeWorkspace?.id);

  // Tick every 1s for IST cut-off & rotating 60s QR pass countdown
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Subscribe to active workspace student collections
  useEffect(() => {
    const wsId = activeWorkspace?.id;
    const uid = user?.uid;
    if (!wsId || !uid || !user?.emailVerified) {
      setLiveMenus([]);
      setMealSlots([]);
      setLiveBookings([]);
      setLiveLeaves([]);
      setLiveInvoices([]);
      setLiveAttendance([]);
      setLiveFeedback([]);
      setLiveComplaints([]);
      setLiveNotifications([]);
      setLiveEvents([]);
      return;
    }

    const unsubs = [
      subscribeSubcollection<MenuPlanDoc>(wsId, "menus", setLiveMenus, {
        orderByField: "serviceDate",
      }),
      subscribeSubcollection<MealSlotConfigDoc>(wsId, "mealSlots", setMealSlots),
      subscribeSubcollection<BookingDoc>(wsId, "bookings", setLiveBookings, {
        uidFilterField: "userId",
        uid,
      }),
      subscribeSubcollection<LeaveRequestDoc>(wsId, "leaveRequests", setLiveLeaves, {
        uidFilterField: "userId",
        uid,
      }),
      subscribeSubcollection<InvoiceDoc>(wsId, "invoices", setLiveInvoices, {
        uidFilterField: "studentUid",
        uid,
      }),
      subscribeSubcollection<AttendanceDoc>(wsId, "attendance", setLiveAttendance, {
        maxRows: 120,
      }),
      subscribeSubcollection<FeedbackDoc>(wsId, "feedback", setLiveFeedback, {
        uidFilterField: "userId",
        uid,
      }),
      subscribeSubcollection<ComplaintDoc>(wsId, "complaints", setLiveComplaints, {
        uidFilterField: "userId",
        uid,
      }),
      subscribeSubcollection<NotificationDoc>(wsId, "notifications", setLiveNotifications, {
        maxRows: 30,
      }),
      subscribeSubcollection<CalendarEventDoc>(wsId, "calendarEvents", setLiveEvents, {
        orderByField: "eventDate",
      }),
    ];
    return () => {
      for (const u of unsubs) u();
    };
  }, [activeWorkspace?.id, user?.emailVerified, user?.uid]);

  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
  const todayIST = useMemo(() => formatISTDateKey(nowDate), [nowDate]);
  const tomorrowIST = useMemo(
    () => formatISTDateKey(new Date(nowMs + 24 * 60 * 60 * 1000)),
    [nowMs],
  );
  const activeDateKey = menuDay === "today" ? todayIST : tomorrowIST;

  const studentName =
    activeMember?.name || user?.displayName || user?.email?.split("@")[0] || "Sample Student";
  const studentCode =
    activeMember?.studentCode ||
    (user?.uid ? `FF-${user.uid.slice(0, 6).toUpperCase()}` : "SAMPLE-01");

  const actor: AuditActor | null = useMemo(() => {
    if (!user?.uid) return null;
    return {
      uid: user.uid,
      name: studentName,
      email: user.email || "",
      role: activeMember?.role || "student",
    };
  }, [activeMember?.role, studentName, user?.email, user?.uid]);

  const selectionMap = useMemo(() => {
    if (!isLiveWorkspace) return sampleSelections;
    const map: Record<
      string,
      { status: "booked" | "skipped"; guestCount: number; tiffinRequested: boolean }
    > = {};
    for (const b of liveBookings) {
      map[`${b.serviceDate}:${b.mealType}`] = {
        status: b.status === "skipped" ? "skipped" : "booked",
        guestCount: b.guestCount || 0,
        tiffinRequested: Boolean(b.tiffinRequested),
      };
    }
    return map;
  }, [isLiveWorkspace, liveBookings, sampleSelections]);

  const visibleMeals = useMemo<MealMenuItem[]>(() => {
    if (!isLiveWorkspace) return SAMPLE_MEALS;
    const forDay = liveMenus.filter((m) => m.serviceDate === activeDateKey);
    const slotMap = new Map(mealSlots.map((s) => [s.slot, s]));
    if (forDay.length === 0) {
      const defaults: { slot: MealSlot; en: string; hi: string; timing: string }[] = [
        { slot: "breakfast", en: "Breakfast", hi: "नाश्ता", timing: "07:30 - 09:30 IST" },
        { slot: "lunch", en: "Lunch", hi: "दोपहर का भोजन", timing: "12:30 - 14:30 IST" },
        { slot: "snacks", en: "Evening Snacks", hi: "शाम का नाश्ता", timing: "17:00 - 18:30 IST" },
        { slot: "dinner", en: "Dinner", hi: "रात्रि भोजन", timing: "20:00 - 22:00 IST" },
      ];
      return defaults.map((d) => {
        const cfg = slotMap.get(d.slot);
        return {
          slot: d.slot,
          typeEn: cfg?.label || d.en,
          typeHi: d.hi,
          timing: cfg?.timing || d.timing,
          cutoffLabel: cfg?.cutoffIst,
          items: [],
        };
      });
    }
    return forDay.map((m) => {
      const slot = slotFromMealType(m.mealType);
      const cfg = slotMap.get(slot);
      return {
        slot,
        typeEn: `${m.mealType} — ${m.title}`,
        typeHi: `${m.mealType} — ${m.title}`,
        timing: cfg?.timing || "Scheduled service",
        cutoffLabel: cfg?.cutoffIst,
        items: m.dishes || [],
        calories: m.calories,
        plateCostPaise: m.plateCostPaise,
        allergens: m.allergens,
      };
    });
  }, [activeDateKey, isLiveWorkspace, liveMenus, mealSlots]);

  const activeBroadcast = useMemo(() => {
    if (isLiveWorkspace) {
      const valid = liveNotifications.filter((n) => {
        if (n.noticeType !== "broadcast" || n.id === dismissedBroadcastId) return false;
        if (n.createdAt) {
          try {
            const ms =
              typeof n.createdAt === "object" && n.createdAt !== null && "toMillis" in n.createdAt
                ? (n.createdAt as { toMillis: () => number }).toMillis()
                : Date.parse(String(n.createdAt));
            if (Number.isFinite(ms) && Date.now() - ms > 7 * 24 * 60 * 60 * 1000) {
              return false;
            }
          } catch {
            // keep if cannot parse
          }
        }
        return true;
      });
      return valid[0] ?? null;
    }
    if (dismissedBroadcastId === "sample-broadcast") return null;
    return {
      id: "sample-broadcast",
      title:
        language === "hi"
          ? "रविवार विशेष भोज · डाइनिंग हॉल A (12:30 PM IST)"
          : "Sunday Special Feast · Dining Hall A (12:30 PM IST)",
      detail:
        language === "hi"
          ? "शाम के नाश्ते से पहले RSVP की पुष्टि करें। मेहमान पास की सीमा 2 है।"
          : "Confirm your Feast RSVP below before evening snacks cut-off. Max 2 guest tokens per student.",
    };
  }, [dismissedBroadcastId, isLiveWorkspace, language, liveNotifications]);

  const totalExtraGuests = useMemo(
    () => Object.values(selectionMap).reduce((sum, item) => sum + (item.guestCount || 0), 0),
    [selectionMap],
  );

  const approvedLeaveDays = useMemo(() => {
    if (!isLiveWorkspace) return sampleLeaves;
    return liveLeaves
      .filter((l) => l.status === "approved")
      .reduce((sum, l) => sum + (l.days || 0), 0);
  }, [isLiveWorkspace, liveLeaves, sampleLeaves]);

  const dynamicPass = useMemo(
    () =>
      generateDynamicDiningPassToken(
        studentCode,
        activeWorkspace?.id?.slice(0, 6).toUpperCase() || "HALL",
        nowMs,
      ),
    [activeWorkspace?.id, nowMs, studentCode],
  );

  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    const payload = `FFPASS:${studentCode}:${dynamicPass.token}`;
    QRCode.toDataURL(payload, {
      margin: 2,
      width: 280,
      color: { dark: "#0A1F1C", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.warn("[Student QR] Generation error:", err);
      });
    return () => {
      active = false;
    };
  }, [dynamicPass.token, studentCode]);

  const planMonthlyPaise = activeWorkspace?.monthlyFeePaise ?? 420_000;
  const perDayRebatePaise = activeWorkspace?.perDayRebatePaise ?? 8_500;
  const guestMealUnitPaise = activeWorkspace?.guestMealUnitPaise ?? 9_000;
  const minRebateDays = activeWorkspace?.minRebateDays ?? 3;

  const leaveDateValidation = useMemo(() => {
    if (!leaveStart || !leaveEnd) return null;
    return validateLeaveDateRange(leaveStart, leaveEnd);
  }, [leaveEnd, leaveStart]);

  const pendingLeaveDaysPreview = useMemo(() => {
    if (!leaveDateValidation || !leaveDateValidation.valid) return 0;
    return leaveDateValidation.days;
  }, [leaveDateValidation]);

  const leaveRebatePreview = useMemo(() => {
    if (!pendingLeaveDaysPreview) return null;
    return evaluateLeaveRebateEligibility({
      days: pendingLeaveDaysPreview,
      minRebateDays,
      perDayRebatePaise,
    });
  }, [minRebateDays, pendingLeaveDaysPreview, perDayRebatePaise]);

  const monthlyBill = useMemo(
    () =>
      computeMonthlyMessBillPaise({
        planMonthlyPaise,
        daysInMonth: 30,
        activeDays: 30,
        approvedLeaveDays,
        perDayRebatePaise,
        guestMealCount: totalExtraGuests,
        guestMealUnitPaise,
        gstRateBps: 500,
      }),
    [approvedLeaveDays, guestMealUnitPaise, perDayRebatePaise, planMonthlyPaise, totalExtraGuests],
  );

  const effectiveAttendance = useMemo(() => {
    if (isLiveWorkspace) return liveAttendance;
    return Object.entries(sampleCheckIns).map(([key, servedAt]) => {
      const [serviceDate = todayIST, mealType = "lunch"] = key.split(":");
      return { studentCode, serviceDate, mealType, servedAt };
    });
  }, [isLiveWorkspace, liveAttendance, sampleCheckIns, studentCode, todayIST]);

  const effectiveFeedback = isLiveWorkspace ? liveFeedback : sampleFeedback;
  const effectiveComplaints = isLiveWorkspace ? liveComplaints : sampleComplaints;

  const updateMealSelection = async (
    slot: MealSlot,
    nextStatus: "booked" | "skipped",
    nextGuests: number,
    nextTiffin: boolean,
  ) => {
    const cutoff = canModifyMealSelection(slot, activeDateKey, nowDate);
    if (!cutoff.allowed) {
      toast.error(`Cut-off time (${cutoff.cutoffIstLabel}) has already passed for ${slot}.`);
      return;
    }

    const boundedGuests = Math.max(0, Math.min(5, nextGuests));
    const key = `${activeDateKey}:${slot}`;

    if (!isLiveWorkspace || !activeWorkspace?.id || !actor) {
      setSampleSelections((prev) => ({
        ...prev,
        [key]: { status: nextStatus, guestCount: boundedGuests, tiffinRequested: nextTiffin },
      }));
      toast.success(`Sample preview: ${slot} set to ${nextStatus}.`);
      return;
    }

    try {
      await upsertWorkspaceBooking(activeWorkspace.id, actor, {
        studentCode,
        serviceDate: activeDateKey,
        mealType: slot,
        status: nextStatus,
        guestCount: boundedGuests,
        tiffinRequested: nextTiffin,
      });
      markWriteRecorded();
      toast.success(
        nextStatus === "skipped"
          ? `Skipped ${slot} on ${activeDateKey}. Kitchen demand updated.`
          : nextTiffin
            ? `Tiffin/sick tray requested for ${slot}.`
            : `Updated ${slot} (${boundedGuests} guest${boundedGuests === 1 ? "" : "s"}).`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save meal preference.");
    }
  };

  const toggleFeedbackTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag].slice(0, 5),
    );
  };

  const handleRateSubmit = async (meal: MealMenuItem) => {
    if (savingFeedback) return;
    const mod = moderateFeedbackContent(feedbackText);
    const dishRatings = ratedDish.trim()
      ? [{ dish: ratedDish.trim(), rating: selectedStars }]
      : undefined;

    if (!isLiveWorkspace || !activeWorkspace?.id || !actor) {
      setSampleFeedback((prev) => [
        {
          id: `sample-fb-${Date.now()}`,
          workspaceId: "sample",
          userId: "sample-student",
          studentName,
          mealType: meal.slot,
          serviceDate: activeDateKey,
          rating: selectedStars,
          category: "taste",
          tags: selectedTags,
          ...(dishRatings ? { dishRatings } : {}),
          isAnonymous,
          moderationStatus: mod.moderationStatus,
          comment: feedbackText.trim() || "Rated via Sample Preview",
          status: "open",
          createdBy: "sample-student",
        },
        ...prev,
      ]);
      toast.success(
        mod.moderationStatus === "flagged"
          ? "Sample rating queued for moderation review."
          : `Sample preview: ${selectedStars}-star rating saved.`,
      );
      setRatingMeal(null);
      setFeedbackText("");
      setRatedDish("");
      return;
    }

    setSavingFeedback(true);
    try {
      await createSubDoc(
        activeWorkspace.id,
        "feedback",
        actor,
        {
          userId: actor.uid,
          studentName,
          mealType: meal.slot,
          serviceDate: activeDateKey,
          rating: selectedStars,
          category: "taste",
          tags: selectedTags,
          ...(dishRatings ? { dishRatings } : {}),
          isAnonymous,
          moderationStatus: mod.moderationStatus,
          comment: feedbackText.trim() || "Rated via Student Portal",
          status: "open",
        },
        { auditSummary: `Student rated ${meal.slot} ${selectedStars}/5.` },
      );
      markWriteRecorded();
      toast.success(
        mod.moderationStatus === "flagged"
          ? "Rating saved and held for moderator review."
          : `Thank you! ${selectedStars}-star rating saved to Firestore.`,
      );
      setRatingMeal(null);
      setFeedbackText("");
      setRatedDish("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save meal feedback.");
    } finally {
      setSavingFeedback(false);
    }
  };

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingLeave) return;
    if (!leaveStart || !leaveEnd) {
      toast.error("Please select both start and end dates.");
      return;
    }
    const validation = validateLeaveDateRange(leaveStart, leaveEnd);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }
    const days = validation.days;
    const rebateCheck = evaluateLeaveRebateEligibility({
      days,
      minRebateDays,
      perDayRebatePaise,
    });

    if (!isLiveWorkspace || !activeWorkspace?.id || !actor) {
      if (rebateCheck.rebateEligible) {
        setSampleLeaves((prev) => prev + days);
      }
      toast.success(`Sample preview: ${rebateCheck.noteEn}`);
      setLeaveStart("");
      setLeaveEnd("");
      setLeaveReason("");
      return;
    }

    setSavingLeave(true);
    try {
      await createSubDoc(
        activeWorkspace.id,
        "leaveRequests",
        actor,
        {
          userId: actor.uid,
          studentCode,
          studentName,
          startDate: leaveStart,
          endDate: leaveEnd,
          days,
          reason: leaveReason.trim(),
          status: "pending",
          rebatePaise: rebateCheck.rebatePaise,
        },
        {
          auditSummary: `Submitted ${days}-day mess leave (${leaveStart} to ${leaveEnd}; rebate=${rebateCheck.rebateEligible ? "yes" : "below min days"}).`,
        },
      );
      markWriteRecorded();
      toast.success(rebateCheck.noteEn);
      setLeaveStart("");
      setLeaveEnd("");
      setLeaveReason("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit leave request.");
    } finally {
      setSavingLeave(false);
    }
  };

  const handleCancelLeave = async (leaveId: string) => {
    if (!isLiveWorkspace || !activeWorkspace?.id || !actor) {
      setSampleLeaves((prev) => Math.max(0, prev - 1));
      toast.success("Sample preview: leave cancelled.");
      return;
    }
    try {
      await cancelPendingLeaveRequestAtomic(activeWorkspace.id, leaveId, actor);
      markWriteRecorded();
      toast.success("Leave request cancelled successfully.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to cancel leave request.");
    }
  };

  const handleComplaintPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    try {
      const compactUrl = await compressImageFileToDataUrl(file);
      setCompPhotoDataUrl(compactUrl);
      toast.success("Photo compressed and attached.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not attach photo.");
    } finally {
      setCompressingPhoto(false);
      e.target.value = "";
    }
  };

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingComplaint) return;
    if (!compSubject.trim() || !compDescription.trim()) return;
    const esc = normalizeComplaintPriorityAndEscalation(compCategory, compPriority);
    const slaDeadlineAt = computeComplaintSlaDeadline(new Date().toISOString(), esc.priority);

    if (!isLiveWorkspace || !activeWorkspace?.id || !actor) {
      setSampleComplaints((prev) => [
        {
          id: `sample-comp-${Date.now()}`,
          workspaceId: "sample",
          userId: "sample-student",
          studentName,
          category: compCategory,
          subject: compSubject.trim(),
          description: compDescription.trim(),
          priority: esc.priority,
          status: "open",
          slaDeadlineAt,
          ...(esc.escalatedToRoles.length ? { escalatedToRoles: esc.escalatedToRoles } : {}),
          ...(compPhotoDataUrl ? { photoDataUrl: compPhotoDataUrl } : {}),
          createdBy: "sample-student",
        },
        ...prev,
      ]);
      toast.success(
        esc.autoEscalated
          ? "Sample ticket auto-escalated to Admin & Warden (4h SLA)."
          : "Sample complaint ticket logged.",
      );
      setCompSubject("");
      setCompDescription("");
      setCompPhotoDataUrl(undefined);
      return;
    }

    setSavingComplaint(true);
    try {
      await createSubDoc(
        activeWorkspace.id,
        "complaints",
        actor,
        {
          userId: actor.uid,
          studentName,
          category: compCategory,
          subject: compSubject.trim(),
          description: compDescription.trim(),
          priority: esc.priority,
          status: "open",
          slaDeadlineAt,
          ...(esc.escalatedToRoles.length ? { escalatedToRoles: esc.escalatedToRoles } : {}),
          ...(compPhotoDataUrl ? { photoDataUrl: compPhotoDataUrl } : {}),
        },
        { auditSummary: `Student filed ${compCategory} ticket "${compSubject.trim()}".` },
      );

      if (esc.autoEscalated) {
        await createSubDoc(activeWorkspace.id, "notifications", actor, {
          title: `Hygiene Escalation: ${compSubject.trim()}`.slice(0, 140),
          detail:
            `${studentName} (${studentCode}) raised a Hygiene ticket auto-escalated to Admin & Warden.`.slice(
              0,
              500,
            ),
          priority: "High",
          noticeType: "alert",
          page: "feedback",
          readBy: [],
        });
      }

      markWriteRecorded();
      toast.success(
        esc.autoEscalated
          ? "Hygiene ticket auto-escalated to Admin & Warden (4h SLA)."
          : "Complaint ticket submitted with SLA tracking.",
      );
      setCompSubject("");
      setCompDescription("");
      setCompPhotoDataUrl(undefined);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit complaint.");
    } finally {
      setSavingComplaint(false);
    }
  };

  const handleFeastRsvp = async (eventId: string, currentCodes: string[]) => {
    if (!isLiveWorkspace || !activeWorkspace?.id || !actor) {
      setSampleEventRsvps((prev) =>
        prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId],
      );
      toast.success("Sample Feast RSVP updated.");
      return;
    }
    const nextCodes = currentCodes.includes(studentCode)
      ? currentCodes.filter((c) => c !== studentCode)
      : [...currentCodes, studentCode];
    try {
      await updateSubDoc(
        activeWorkspace.id,
        "calendarEvents",
        eventId,
        actor,
        { rsvpStudentCodes: nextCodes },
        `Student ${studentCode} updated Feast RSVP (${nextCodes.length}).`,
      );
      markWriteRecorded();
      toast.success(
        currentCodes.includes(studentCode) ? "RSVP cancelled." : "Feast RSVP confirmed!",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update RSVP.");
    }
  };

  const handleStudentUpiPay = async () => {
    if (upiBusy) return;
    const openInvoice = liveInvoices.find(
      (inv) => inv.status !== "paid" && inv.totalPayablePaise > inv.paidPaise,
    );
    const amountPaise = openInvoice
      ? Math.max(100, openInvoice.totalPayablePaise - openInvoice.paidPaise)
      : Math.max(100, monthlyBill.totalPayablePaise);
    const invoiceId = openInvoice?.id || `est_${todayIST.slice(0, 7)}_${studentCode}`;
    const monthKey = openInvoice?.monthKey || todayIST.slice(0, 7);

    setUpiBusy(true);
    setUpiOutcome(null);
    try {
      const normalizedVpa = upiVpa.trim().toLowerCase();
      if (!isLiveWorkspace || !activeWorkspace?.id || !openInvoice) {
        const orderId = `order_sample_${invoiceId.slice(-6)}_${Date.now().toString(36).slice(-4)}`;
        const paymentId = `pay_sample_${orderId.slice(-6)}`;
        const receiptNo = `FF-UPI-${studentCode.replace(/[^A-Z0-9]/g, "")}-${orderId.slice(-6).toUpperCase()}`;
        const finalStatus: "captured" | "pending" | "failed" = normalizedVpa.startsWith("fail@")
          ? "failed"
          : normalizedVpa.startsWith("pending@")
            ? "pending"
            : "captured";

        setUpiOutcome({
          status: finalStatus,
          orderId,
          paymentId,
          receiptNo,
          amountRupees: Number((amountPaise / 100).toFixed(2)),
          monthKey,
          message:
            isLiveWorkspace && !openInvoice
              ? "No issued invoice found yet — simulated against monthly estimate."
              : finalStatus === "captured"
                ? `Sample Preview (local Test-Mode UPI): receipt ${receiptNo} generated.`
                : finalStatus === "pending"
                  ? "Sample Preview: UPI payment pending bank confirmation."
                  : "Sample Preview: simulated bank decline (fail@razorpay).",
        });
        if (finalStatus === "captured") {
          toast.success(`Sample UPI payment verified (${receiptNo})`);
        } else if (finalStatus === "pending") {
          toast.info("Sample UPI payment pending confirmation.");
        } else {
          toast.error("Sample UPI payment declined (fail@razorpay).");
        }
        return;
      }

      const idToken = await getFirebaseAuth().currentUser?.getIdToken();
      if (!idToken) {
        throw new Error("Please sign in with a verified account to pay your mess bill.");
      }

      const idempotencyKey = `${activeWorkspace.id}:${invoiceId}:${amountPaise}:${normalizedVpa}`;
      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          invoiceId,
          studentCode,
          studentName,
          amountPaise,
          vpa: upiVpa.trim(),
          idempotencyKey,
        }),
      });
      const orderJson = (await orderRes.json()) as {
        error?: string;
        order?: { orderId: string };
        orderToken?: string;
        testCheckoutToken?: { paymentId: string; signature: string };
      };
      if (!orderRes.ok || !orderJson.order) {
        throw new Error(orderJson.error || "Failed to initialize Test UPI order.");
      }

      const verifyRes = await fetch("/api/payments/verify-signature", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId: orderJson.order.orderId,
          orderToken: orderJson.orderToken,
          paymentId:
            orderJson.testCheckoutToken?.paymentId ||
            `pay_test_${orderJson.order.orderId.slice(-8)}`,
          signature: orderJson.testCheckoutToken?.signature || "missing_signature",
          vpa: upiVpa.trim(),
        }),
      });
      const verifyJson = (await verifyRes.json()) as {
        error?: string;
        message?: string;
        order?: {
          orderId: string;
          paymentId?: string;
          status: "captured" | "pending" | "failed";
          receiptNo?: string;
        };
      };

      const finalStatus =
        verifyJson.order?.status || (verifyRes.status === 202 ? "pending" : "failed");
      const receiptNo =
        verifyJson.order?.receiptNo ||
        `FF-UPI-${studentCode.replace(/[^A-Z0-9]/g, "")}-${orderJson.order.orderId.slice(-6).toUpperCase()}`;

      if (isLiveWorkspace && activeWorkspace?.id && actor && openInvoice) {
        await recordOnlineUpiPaymentAtomic({
          workspaceId: activeWorkspace.id,
          invoice: openInvoice,
          amountPaise,
          gatewayOrderId: orderJson.order.orderId,
          gatewayPaymentId:
            verifyJson.order?.paymentId || `pay_test_${orderJson.order.orderId.slice(-8)}`,
          gatewayStatus: finalStatus,
          receiptNo,
          actor,
          canUpdateInvoiceDirectly: false,
        });
        markWriteRecorded();
      }

      setUpiOutcome({
        status: finalStatus,
        orderId: orderJson.order.orderId,
        ...(verifyJson.order?.paymentId ? { paymentId: verifyJson.order.paymentId } : {}),
        receiptNo,
        amountRupees: Number((amountPaise / 100).toFixed(2)),
        monthKey,
        message:
          finalStatus === "captured"
            ? `Test UPI payment verified & receipt saved (${receiptNo}).`
            : finalStatus === "pending"
              ? verifyJson.message || "UPI payment is pending confirmation."
              : verifyJson.error || "Test UPI payment failed.",
      });

      if (finalStatus === "captured") {
        toast.success(`UPI payment verified (${receiptNo})`);
      } else if (finalStatus === "pending") {
        toast.info("UPI payment pending confirmation.");
      } else {
        toast.error(verifyJson.error || "UPI payment failed.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Test UPI payment failed.";
      setUpiOutcome({
        status: "failed",
        orderId: "N/A",
        amountRupees: Number((amountPaise / 100).toFixed(2)),
        monthKey,
        message: msg,
      });
      toast.error(msg);
    } finally {
      setUpiBusy(false);
    }
  };

  const handleDownloadBillSummary = () => {
    exportToPrintablePDF({
      title: `Monthly Mess Bill Summary`,
      institutionName: activeWorkspace?.name || "FoodFlow Sample Dining Hall",
      subtitle: `Student: ${studentName} (${studentCode})`,
      dateRange: todayIST.slice(0, 7),
      summary: [
        { label: "Subscription Fee", value: formatINR(fromPaise(monthlyBill.baseProratedPaise)) },
        {
          label: `Leave Rebate (${approvedLeaveDays}d)`,
          value: `- ${formatINR(fromPaise(monthlyBill.leaveRebatePaise))}`,
        },
        {
          label: `Guest Meals (${totalExtraGuests})`,
          value: `+ ${formatINR(fromPaise(monthlyBill.guestChargesPaise))}`,
        },
        {
          label: "Total Payable (incl. 5% GST)",
          value: formatINR(fromPaise(monthlyBill.totalPayablePaise)),
        },
      ],
      headers: ["Line Item", "Calculation", "Amount (INR)"],
      rows: [
        [
          "Standard Monthly Mess Subscription",
          "30 days active",
          formatINR(fromPaise(monthlyBill.baseProratedPaise)),
        ],
        [
          "Approved Hostel Leave Rebate",
          `${approvedLeaveDays} days @ ${formatINR(fromPaise(perDayRebatePaise))}/day`,
          `- ${formatINR(fromPaise(monthlyBill.leaveRebatePaise))}`,
        ],
        [
          "Guest Meals",
          `${totalExtraGuests} plate(s) @ ${formatINR(fromPaise(guestMealUnitPaise))}`,
          `+ ${formatINR(fromPaise(monthlyBill.guestChargesPaise))}`,
        ],
        [
          "GST (5%)",
          "On net taxable mess charges",
          `+ ${formatINR(fromPaise(monthlyBill.gstPaise))}`,
        ],
        [
          "Total Payable",
          "Integer paise verified",
          formatINR(fromPaise(monthlyBill.totalPayablePaise)),
        ],
      ],
    });
  };

  const copy = UI_COPY[language];
  const initials = studentName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const displayedEvents: CalendarEventDoc[] = useMemo(() => {
    if (isLiveWorkspace) return liveEvents;
    return [
      {
        id: "sample-feast-1",
        workspaceId: "sample",
        eventDate: tomorrowIST,
        title: language === "hi" ? "रविवार विशेष थाली भोज" : "Sunday Special Thali Feast",
        description:
          language === "hi"
            ? "पनीर टिक्का मसाला, दाल मखनी, पुलाव और गुलाब जामुन।"
            : "Paneer Tikka Masala, Dal Makhani, Veg Pulao & Gulab Jamun.",
        attendanceFactor: 1.2,
        rsvpStudentCodes: sampleEventRsvps.includes("sample-feast-1")
          ? [studentCode, "ST-102", "ST-109"]
          : ["ST-102", "ST-109"],
        createdBy: "sample",
      },
    ];
  }, [isLiveWorkspace, language, liveEvents, sampleEventRsvps, studentCode, tomorrowIST]);

  const activeHallLabel = activeWorkspace?.name || "Main Dining Hall (Sample)";

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-10">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 px-3 py-2.5 shadow-xs backdrop-blur-md sm:px-4">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Link to="/overview" className="shrink-0" title="Back to Mess Operations">
              <BrandMark className="size-8 rounded-xl shadow-xs sm:size-9" />
            </Link>
            <div className="min-w-0">
              <span className="block whitespace-nowrap font-display text-sm font-bold leading-tight text-foreground">
                FoodFlow Dining
              </span>
              <span className="block truncate text-[11px] font-semibold text-primary">
                {isLiveWorkspace ? activeWorkspace?.name : copy.brandSubSample}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <PWAInstallButton />
            <ThemeToggle />
            {!user && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void signInWithGoogle()
                    .then((u) => {
                      toast.success(`Signed in as ${u.displayName || u.email || "Student"}`);
                    })
                    .catch((err) => {
                      const code =
                        typeof err === "object" && err !== null && "code" in err
                          ? String((err as { code?: unknown }).code ?? "")
                          : "";
                      if (code === "auth/redirecting-to-google") {
                        toast.info(
                          "Popup was blocked by the browser. Redirecting to Google sign-in...",
                        );
                      } else {
                        toast.error(formatFirebaseAuthError(err));
                      }
                    });
                }}
                className="h-9 min-h-[44px] shrink-0 rounded-full border-primary/30 bg-card px-2.5 text-[11px] font-bold text-primary hover:bg-primary-soft"
              >
                <LogIn className="mr-1 size-3.5" />
                <span className="hidden sm:inline">Google Sign-In</span>
                <span className="sm:hidden">Sign In</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void setLanguage(language === "en" ? "hi" : "en")}
              className="h-9 min-h-[44px] shrink-0 rounded-full border border-border bg-card px-2.5 text-xs font-bold text-foreground"
              aria-label="Toggle language"
            >
              <Globe className="mr-1 size-3.5 text-primary" />
              {language === "en" ? "हिंदी" : "EN"}
            </Button>
            <div
              title={studentName}
              aria-label={`Student: ${studentName}`}
              className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary"
            >
              {initials}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-3.5 pt-3.5 sm:px-4 sm:pt-4">
        {!isLiveWorkspace && (
          <div className="mb-3 flex flex-col gap-2 rounded-2xl border border-saffron/60 bg-saffron-soft p-3 text-xs text-saffron-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <strong className="font-bold">Sample preview:</strong> Join your college or hostel
              mess workspace to sync live skips, meal passes, and monthly billing.
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/onboarding"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground shadow-xs hover:bg-primary/90"
              >
                Join Mess
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}

        {activeBroadcast && (
          <div className="mb-3 flex items-start justify-between gap-2 rounded-2xl border border-saffron/50 bg-saffron-soft px-3.5 py-2.5 text-xs text-saffron-foreground">
            <div className="flex items-start gap-2">
              <Megaphone className="mt-0.5 size-4 shrink-0 text-warning" />
              <div>
                <p className="font-bold">{activeBroadcast.title}</p>
                <p className="text-[11px] opacity-90">{activeBroadcast.detail}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => setDismissedBroadcastId(activeBroadcast.id)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-foreground/60 hover:bg-black/5 hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Student dining navigation"
          className="mb-4 grid grid-cols-5 gap-1 rounded-2xl border border-border bg-card p-1.5 shadow-xs"
        >
          {(
            [
              { id: "menu", label: copy.tabs.menu, icon: Utensils },
              { id: "pass", label: copy.tabs.pass, icon: QrCode },
              { id: "leave", label: copy.tabs.leave, icon: Calendar },
              { id: "bill", label: copy.tabs.bill, icon: Receipt },
              { id: "support", label: copy.tabs.support, icon: MessageSquareWarning },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold leading-tight transition-all ${
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: MENU + 3-TAP SKIP + TIFFIN + GUEST MEAL + CHECK-IN GATED RATING + FEAST RSVP */}
        {activeTab === "menu" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl border border-border bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setMenuDay("today")}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                    menuDay === "today"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  {copy.today}
                </button>
                <button
                  type="button"
                  onClick={() => setMenuDay("tomorrow")}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                    menuDay === "tomorrow"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  {copy.tomorrow}
                </button>
              </div>
              <Badge className="border border-primary/20 bg-primary-soft text-[10px] font-bold text-primary">
                {activeHallLabel} · {activeDateKey}
              </Badge>
            </div>

            {visibleMeals.map((meal) => {
              const selKey = `${activeDateKey}:${meal.slot}`;
              const current = selectionMap[selKey] ?? {
                status: "booked" as const,
                guestCount: 0,
                tiffinRequested: false,
              };
              const cutoff = canModifyMealSelection(meal.slot, activeDateKey, nowDate);
              const isSkipped = current.status === "skipped";
              const eligibility = checkFeedbackEligibility({
                attendanceRecords: effectiveAttendance,
                existingFeedback: effectiveFeedback,
                userId: user?.uid ?? "sample-student",
                studentCode,
                serviceDate: activeDateKey,
                mealType: meal.slot,
                nowMs,
              });

              return (
                <div
                  key={meal.slot}
                  className={`overflow-hidden rounded-3xl border p-5 shadow-xs transition-all ${
                    isSkipped
                      ? "border-saffron/60 bg-saffron-soft/40"
                      : "border-border bg-card hover:shadow-sm"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-foreground">
                        {language === "hi" ? meal.typeHi : meal.typeEn}
                      </h3>
                      <Badge
                        className={
                          isSkipped
                            ? "border border-warning/30 bg-warning-soft text-[10px] font-bold text-warning"
                            : "border border-success/30 bg-success-soft text-[10px] font-bold text-success"
                        }
                      >
                        {isSkipped ? copy.skipped : copy.scheduled}
                      </Badge>
                      {current.tiffinRequested && !isSkipped && (
                        <Badge className="border border-primary/20 bg-primary-soft text-[10px] font-bold text-primary">
                          Tiffin Tray
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Clock className="size-3.5 text-primary" />
                      {meal.timing}
                    </div>
                  </div>

                  <div className="py-3">
                    {meal.items.length > 0 ? (
                      <ul className="space-y-1 text-xs font-medium text-foreground">
                        {meal.items.map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Menu dishes not published for this date yet — you can still skip or request
                        a tiffin before cut-off.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-muted/60 p-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={!cutoff.allowed}
                        variant={isSkipped ? "default" : "outline"}
                        onClick={() =>
                          void updateMealSelection(
                            meal.slot,
                            isSkipped ? "booked" : "skipped",
                            isSkipped ? current.guestCount : 0,
                            false,
                          )
                        }
                        className={`h-10 min-h-[44px] rounded-full px-3.5 text-xs font-bold ${
                          isSkipped
                            ? "bg-saffron text-saffron-foreground hover:bg-saffron/90"
                            : "border-border bg-card text-foreground"
                        }`}
                      >
                        {!cutoff.allowed ? (
                          <>
                            <Lock className="mr-1.5 size-3.5" />
                            {copy.locked}
                          </>
                        ) : isSkipped ? (
                          <>
                            <CheckCircle2 className="mr-1.5 size-3.5" />
                            Re-book
                          </>
                        ) : (
                          copy.skipMeal
                        )}
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        disabled={!cutoff.allowed || isSkipped}
                        variant={current.tiffinRequested ? "default" : "outline"}
                        onClick={() =>
                          void updateMealSelection(
                            meal.slot,
                            "booked",
                            current.guestCount,
                            !current.tiffinRequested,
                          )
                        }
                        className={`h-10 min-h-[44px] rounded-full px-3 text-xs font-semibold ${
                          current.tiffinRequested ? "bg-primary text-primary-foreground" : "bg-card"
                        }`}
                      >
                        <PackageCheck className="mr-1.5 size-3.5" />
                        {copy.tiffinLabel}
                      </Button>

                      <span className="text-[11px] font-medium text-muted-foreground">
                        Cut-off: {meal.cutoffLabel || cutoff.cutoffIstLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <UserPlus className="size-3.5 text-primary" />
                      <span className="text-[11px] font-semibold text-foreground">
                        {copy.guestLabel}:
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove guest from ${meal.typeEn}`}
                        disabled={!cutoff.allowed || isSkipped || current.guestCount <= 0}
                        onClick={() =>
                          void updateMealSelection(
                            meal.slot,
                            "booked",
                            current.guestCount - 1,
                            current.tiffinRequested,
                          )
                        }
                        className="flex size-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-5 text-center font-mono text-xs font-bold text-foreground">
                        {current.guestCount}
                      </span>
                      <button
                        type="button"
                        aria-label={`Add guest to ${meal.typeEn}`}
                        disabled={!cutoff.allowed || isSkipped || current.guestCount >= 5}
                        onClick={() =>
                          void updateMealSelection(
                            meal.slot,
                            "booked",
                            current.guestCount + 1,
                            current.tiffinRequested,
                          )
                        }
                        className="flex size-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                      {meal.plateCostPaise ? (
                        <span className="font-semibold text-primary">
                          ₹{Math.round(meal.plateCostPaise / 100)}/plate
                        </span>
                      ) : null}
                      {meal.calories && <span>{meal.calories}</span>}
                      {meal.allergens && meal.allergens.length > 0 && (
                        <span>Allergens: {meal.allergens.join(", ")}</span>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRatingMeal(ratingMeal === meal.slot ? null : meal.slot)}
                      className="h-9 min-h-[44px] rounded-full border-primary/40 px-3.5 text-xs font-bold text-primary hover:bg-primary-soft"
                    >
                      <Star className="mr-1 size-3.5 fill-saffron text-saffron" />
                      {copy.rateMeal}
                    </Button>
                  </div>

                  {ratingMeal === meal.slot && (
                    <div className="mt-4 space-y-3 rounded-2xl border border-border bg-muted/40 p-3.5">
                      {!eligibility.eligible ? (
                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-start gap-2 rounded-xl border border-saffron/50 bg-saffron-soft p-2.5 text-saffron-foreground">
                            <Lock className="mt-0.5 size-3.5 shrink-0 text-warning" />
                            <span>
                              {language === "hi" ? eligibility.messageHi : eligibility.messageEn}
                            </span>
                          </div>
                          {!isLiveWorkspace && eligibility.reasonCode === "not_checked_in" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 bg-card text-[11px]"
                              onClick={() => {
                                setSampleCheckIns((prev) => ({
                                  ...prev,
                                  [selKey]: new Date().toISOString(),
                                }));
                                toast.success(
                                  "Sample QR check-in recorded — 1-tap rating unlocked!",
                                );
                              }}
                            >
                              Simulate QR Check-In (Sample Preview)
                            </Button>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-xs font-bold text-foreground">
                            <span>Rate {meal.typeEn} (Check-in Verified)</span>
                            <div className="flex gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setSelectedStars(star)}
                                  className="text-saffron transition-transform hover:scale-110"
                                >
                                  <Star
                                    className={`size-4 ${
                                      star <= selectedStars
                                        ? "fill-saffron text-saffron"
                                        : "text-border"
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {FEEDBACK_TAGS.map((tag) => {
                              const active = selectedTags.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => toggleFeedbackTag(tag)}
                                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                                    active
                                      ? "border-primary bg-primary-soft text-primary"
                                      : "border-border bg-card text-muted-foreground"
                                  }`}
                                >
                                  #{tag}
                                </button>
                              );
                            })}
                          </div>

                          {meal.items.length > 0 && (
                            <Select
                              value={ratedDish || "__none__"}
                              onValueChange={(v) => setRatedDish(v === "__none__" ? "" : v)}
                            >
                              <SelectTrigger className="h-8 bg-card text-xs">
                                <SelectValue placeholder="Optional: tag specific dish..." />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__none__">Entire meal thali</SelectItem>
                                {meal.items.map((item) => (
                                  <SelectItem key={item} value={item}>
                                    {item}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}

                          <Textarea
                            value={feedbackText}
                            onChange={(e) => setFeedbackText(e.target.value)}
                            placeholder="Was the food hot, fresh, and tasty? Any suggestions for chef?"
                            className="rounded-xl bg-card text-xs"
                            rows={2}
                          />

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
                              <input
                                type="checkbox"
                                checked={isAnonymous}
                                onChange={(e) => setIsAnonymous(e.target.checked)}
                                className="size-3.5 accent-primary"
                              />
                              Post anonymously
                            </label>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setRatingMeal(null)}
                                className="h-7 text-xs font-bold"
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                disabled={savingFeedback}
                                onClick={() => void handleRateSubmit(meal)}
                                className="h-7 rounded-full bg-primary text-xs font-bold text-primary-foreground"
                              >
                                {savingFeedback ? "Saving..." : "Submit Feedback"}
                              </Button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {displayedEvents.length > 0 && (
              <div className="space-y-3 rounded-3xl border border-border bg-card p-5 shadow-xs">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
                  <Sparkles className="size-4 text-warning" />
                  {copy.feastTitle}
                </h3>
                <div className="space-y-2.5">
                  {displayedEvents.slice(0, 4).map((ev) => {
                    const rsvps = ev.rsvpStudentCodes ?? [];
                    const hasRsvp = rsvps.includes(studentCode);
                    return (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-muted/40 p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-foreground">{ev.title}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {ev.eventDate} &bull; {rsvps.length} attending
                          </p>
                          {ev.description && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {ev.description}
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant={hasRsvp ? "default" : "outline"}
                          className={
                            hasRsvp
                              ? "h-8 rounded-full bg-primary text-[11px] font-bold text-primary-foreground"
                              : "h-8 rounded-full border-primary/40 text-[11px] font-bold text-primary"
                          }
                          onClick={() => void handleFeastRsvp(ev.id, rsvps)}
                        >
                          {hasRsvp ? copy.feastRsvped : copy.feastRsvp}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ROTATING 60s QR DINING PASS */}
        {activeTab === "pass" && (
          <div className="space-y-4 text-center">
            <div className="space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
                <Sparkles className="size-3.5 text-success" /> {copy.qrBadge}
              </div>

              <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
                <User className="size-8" />
              </div>

              <div>
                <h2 className="font-display text-xl font-bold text-foreground">{studentName}</h2>
                <p className="font-mono text-xs font-semibold text-muted-foreground">
                  ID: {studentCode} &bull; {activeHallLabel} &bull; {todayIST}
                </p>
              </div>

              <div className="mx-auto flex max-w-[260px] flex-col items-center justify-center rounded-2xl border-2 border-primary/40 bg-white p-4 shadow-inner">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Dining Pass QR"
                    className="size-48 rounded-lg object-contain"
                  />
                ) : (
                  <QrCode className="size-44 text-slate-900" />
                )}
                <span className="mt-2.5 font-mono text-xs font-bold tracking-widest text-[#0B5D55]">
                  {dynamicPass.token}
                </span>
              </div>

              <div className="rounded-2xl border border-saffron/40 bg-saffron-soft p-3 text-xs font-semibold text-saffron-foreground">
                Token rotates in{" "}
                <span className="font-mono font-bold">
                  00:{String(dynamicPass.expiresInSeconds).padStart(2, "0")}
                </span>{" "}
                sec to prevent screenshot sharing
              </div>

              <p className="text-[11px] text-muted-foreground">{copy.qrHint}</p>
            </div>
          </div>
        )}

        {/* TAB 3: LEAVE / REBATE REQUEST */}
        {activeTab === "leave" && (
          <div className="space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-foreground">{copy.leaveTitle}</h2>
              <p className="text-xs text-muted-foreground">
                Rebate of {formatINR(fromPaise(perDayRebatePaise))}/day applies when approved leave
                is <strong>&ge; {minRebateDays} consecutive days</strong>.
              </p>
            </div>

            <form onSubmit={(e) => void handleLeaveSubmit(e)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-foreground">Start Date</Label>
                  <Input
                    type="date"
                    value={leaveStart}
                    onChange={(e) => setLeaveStart(e.target.value)}
                    className="h-10 rounded-xl bg-card"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-foreground">End Date</Label>
                  <Input
                    type="date"
                    value={leaveEnd}
                    min={leaveStart || undefined}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className="h-10 rounded-xl bg-card"
                    required
                  />
                </div>
              </div>

              {leaveDateValidation && !leaveDateValidation.valid && (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive-soft p-3 text-xs font-medium text-destructive"
                >
                  {leaveDateValidation.error}
                </div>
              )}

              {leaveRebatePreview && (
                <div
                  className={`rounded-xl border p-3 text-xs font-medium ${
                    leaveRebatePreview.rebateEligible
                      ? "border-success/30 bg-success-soft text-success"
                      : "border-warning/30 bg-warning-soft text-warning"
                  }`}
                >
                  {language === "hi" ? leaveRebatePreview.noteHi : leaveRebatePreview.noteEn}
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-xs font-bold text-foreground">Reason for Absence</Label>
                <Input
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="e.g. Home visit / Academic conference / Medical"
                  className="h-10 rounded-xl bg-card"
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={savingLeave || Boolean(leaveDateValidation && !leaveDateValidation.valid)}
                className="h-11 w-full rounded-full bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90"
              >
                {savingLeave ? "Submitting..." : copy.submitLeave}
              </Button>
            </form>

            {isLiveWorkspace && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-xs font-bold text-foreground">
                  Your leave history ({liveLeaves.length})
                </p>
                {liveLeaves.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No leave requests submitted yet.</p>
                ) : (
                  liveLeaves.map((l) => (
                    <div
                      key={l.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">
                          {l.startDate} to {l.endDate} ({l.days}d)
                        </p>
                        <p className="text-[11px] text-muted-foreground">{l.reason}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={`text-[10px] capitalize ${
                            l.status === "approved"
                              ? "border-success/30 bg-success-soft text-success"
                              : l.status === "rejected"
                                ? "border-destructive/30 bg-destructive-soft text-destructive"
                                : "border-warning/30 bg-warning-soft text-warning"
                          }`}
                        >
                          {l.status}
                        </Badge>
                        {l.status === "pending" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCancelLeave(l.id)}
                            className="h-8 min-h-[36px] rounded-lg border-destructive/30 px-2.5 text-[11px] font-semibold text-destructive hover:bg-destructive-soft"
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PAISE-ACCURATE ITEMISED MONTHLY BILL */}
        {activeTab === "bill" && (
          <div className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-foreground">{copy.billTitle}</h2>
                <span className="block text-xs text-muted-foreground">
                  {studentName} ({studentCode}) · {activeHallLabel}
                </span>
              </div>
              <Badge className="shrink-0 whitespace-nowrap border border-success/30 bg-success-soft font-bold text-success">
                Paise-Exact
              </Badge>
            </div>

            {isLiveWorkspace && liveInvoices.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-foreground">Issued Invoices</p>
                {liveInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{inv.monthKey}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Paid {formatINR(fromPaise(inv.paidPaise))} of{" "}
                        {formatINR(fromPaise(inv.totalPayablePaise))}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        inv.status === "paid"
                          ? "border-success/30 bg-success-soft text-success"
                          : inv.status === "partial"
                            ? "border-warning/30 bg-warning-soft text-warning"
                            : "border-destructive/30 bg-destructive-soft text-destructive"
                      }
                    >
                      {inv.status === "paid"
                        ? "Paid"
                        : inv.status === "partial"
                          ? "Partial due"
                          : "Payment pending"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="flex justify-between gap-2 border-b border-border/60 py-1.5">
                <span className="text-muted-foreground">
                  Standard Monthly Subscription (30 days):
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  {formatINR(fromPaise(monthlyBill.baseProratedPaise))}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border/60 py-1.5">
                <span className="text-muted-foreground">
                  Approved Leave Rebate ({approvedLeaveDays} days @{" "}
                  {formatINR(fromPaise(perDayRebatePaise))}):
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-success">
                  - {formatINR(fromPaise(monthlyBill.leaveRebatePaise))}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border/60 py-1.5">
                <span className="text-muted-foreground">
                  Extra Guest Meals ({totalExtraGuests} @ {formatINR(fromPaise(guestMealUnitPaise))}
                  ):
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  + {formatINR(fromPaise(monthlyBill.guestChargesPaise))}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border/60 py-1.5">
                <span className="text-muted-foreground">GST (5%):</span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  + {formatINR(fromPaise(monthlyBill.gstPaise))}
                </span>
              </div>
              <div className="flex justify-between border-t border-border py-2 text-sm font-bold text-foreground">
                <span>Estimated Payable Amount:</span>
                <span className="font-display text-base tabular-nums text-primary">
                  {formatINR(fromPaise(monthlyBill.totalPayablePaise))}
                </span>
              </div>
            </div>

            {/* Online UPI Payment (TEST MODE ONLY) */}
            <div className="space-y-3 rounded-2xl border border-primary/25 bg-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-foreground">Pay Mess Fee Online via UPI</p>
                  <p className="text-[11px] text-muted-foreground">
                    TEST MODE ONLY · HMAC-SHA256 verified · Zero card details stored
                  </p>
                </div>
                <Badge className="border border-saffron/40 bg-saffron-soft text-[10px] font-bold text-saffron-foreground">
                  TEST MODE
                </Badge>
              </div>
              <div className="space-y-2">
                <Label
                  htmlFor="student-upi-vpa"
                  className="text-[11px] font-semibold text-foreground"
                >
                  Test UPI VPA (choose outcome)
                </Label>
                <Input
                  id="student-upi-vpa"
                  value={upiVpa}
                  onChange={(e) => setUpiVpa(e.target.value)}
                  className="h-9 bg-card text-xs"
                  placeholder="success@razorpay"
                />
                <div className="flex flex-wrap gap-1.5">
                  {["success@razorpay", "pending@razorpay", "fail@razorpay"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setUpiVpa(preset)}
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        upiVpa === preset
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {upiOutcome && (
                <div
                  role="status"
                  className={`rounded-xl border p-3 text-xs ${
                    upiOutcome.status === "captured"
                      ? "border-success/30 bg-success-soft text-success"
                      : upiOutcome.status === "pending"
                        ? "border-warning/30 bg-warning-soft text-warning"
                        : "border-destructive/30 bg-destructive-soft text-destructive"
                  }`}
                >
                  <p className="font-bold uppercase">
                    {upiOutcome.status}: {upiOutcome.message}
                  </p>
                  <p className="mt-1 font-mono text-[10px]">Order: {upiOutcome.orderId}</p>
                  {upiOutcome.status === "captured" && upiOutcome.receiptNo && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-2 h-7 bg-card text-[11px]"
                      onClick={() =>
                        exportPaymentReceiptHTML({
                          receiptNumber: upiOutcome.receiptNo!,
                          institutionName: activeWorkspace?.name || "FoodFlow Sample Dining Hall",
                          studentName,
                          studentCode,
                          monthKey: upiOutcome.monthKey,
                          amountRupees: upiOutcome.amountRupees,
                          method: "upi",
                          referenceNo: upiOutcome.paymentId || upiOutcome.orderId,
                          paidAt: new Date().toISOString(),
                        })
                      }
                    >
                      <Printer className="mr-1 size-3" /> Download Receipt PDF
                    </Button>
                  )}
                </div>
              )}

              <Button
                type="button"
                disabled={upiBusy}
                onClick={() => void handleStudentUpiPay()}
                className="h-11 w-full rounded-full bg-primary text-xs font-bold text-primary-foreground hover:bg-primary/90"
              >
                {upiBusy ? "Verifying Test UPI..." : "Pay Now via UPI (Test Mode)"}
              </Button>
            </div>

            <Button
              variant="outline"
              onClick={handleDownloadBillSummary}
              className="h-11 w-full rounded-full border-primary/40 text-xs font-bold text-primary hover:bg-primary-soft"
            >
              <Download className="mr-2 size-4" /> {copy.downloadBill}
            </Button>
          </div>
        )}

        {/* TAB 5: SUPPORT / COMPLAINT TICKETS WITH PHOTO & SLA */}
        {activeTab === "support" && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleComplaintSubmit(e)}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  {copy.supportTitle}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Tickets are tracked with live SLA timers (4h High / 24h Medium / 48h Low).
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Select value={compCategory} onValueChange={setCompCategory}>
                  <SelectTrigger className="h-10 rounded-xl bg-card text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Hygiene", "Quality", "Billing", "Timing", "Staff"].map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={compPriority}
                  onValueChange={(v) => setCompPriority(v as ComplaintDoc["priority"])}
                >
                  <SelectTrigger className="h-10 rounded-xl bg-card text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low Priority (48h SLA)</SelectItem>
                    <SelectItem value="medium">Medium Priority (24h SLA)</SelectItem>
                    <SelectItem value="high">High Priority (4h SLA)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {compCategory === "Hygiene" && (
                <div className="flex items-center gap-2 rounded-xl border border-saffron/50 bg-saffron-soft p-2.5 text-[11px] font-medium text-saffron-foreground">
                  <ShieldAlert className="size-4 shrink-0 text-warning" />
                  Hygiene tickets auto-escalate to Admin &amp; Warden with a 4-hour SLA.
                </div>
              )}

              <Input
                value={compSubject}
                onChange={(e) => setCompSubject(e.target.value)}
                placeholder="Short summary (e.g. Dining Hall B plate sanitation)"
                className="h-10 rounded-xl bg-card text-xs"
                required
              />

              <Textarea
                value={compDescription}
                onChange={(e) => setCompDescription(e.target.value)}
                placeholder="Describe counter number, meal slot, and details..."
                className="rounded-xl bg-card text-xs"
                rows={3}
                required
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-foreground hover:bg-muted">
                    <Camera className="size-3.5 text-primary" />
                    {compressingPhoto ? "Compressing..." : "Attach Photo (< 90 KB)"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleComplaintPhoto(e)}
                    />
                  </label>
                  {compPhotoDataUrl && (
                    <div className="flex items-center gap-1.5">
                      <img
                        src={compPhotoDataUrl}
                        alt="Attachment"
                        className="size-8 rounded-md border border-border object-cover"
                      />
                      <button
                        type="button"
                        aria-label="Remove photo"
                        onClick={() => setCompPhotoDataUrl(undefined)}
                        className="rounded-full bg-muted p-1 text-muted-foreground"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={savingComplaint || compressingPhoto}
                  className="h-10 rounded-full bg-saffron px-5 text-xs font-bold text-saffron-foreground hover:bg-saffron/90"
                >
                  {savingComplaint ? "Submitting..." : copy.submitComplaint}
                </Button>
              </div>
            </form>

            <div className="space-y-2.5 rounded-3xl border border-border bg-card p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Your Ticket History ({effectiveComplaints.length})
              </h3>
              {effectiveComplaints.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No complaints filed yet.
                </p>
              ) : (
                effectiveComplaints.map((c) => {
                  const sla = formatSlaRemaining(c.slaDeadlineAt, c.status, nowMs);
                  return (
                    <div
                      key={c.id}
                      className="space-y-1.5 rounded-2xl border border-border bg-muted/30 p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-foreground">
                          {c.subject}{" "}
                          <span className="font-normal text-muted-foreground">({c.category})</span>
                        </p>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {c.status}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground">{c.description}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            sla.tone === "red"
                              ? "border-destructive/30 bg-destructive-soft text-destructive"
                              : sla.tone === "amber"
                                ? "border-warning/30 bg-warning-soft text-warning"
                                : "border-success/30 bg-success-soft text-success"
                          }`}
                        >
                          <Clock3 className="mr-1 size-2.5" />
                          {sla.label}
                        </Badge>
                        {c.escalatedToRoles && c.escalatedToRoles.length > 0 && (
                          <Badge
                            variant="outline"
                            className="border-destructive/30 bg-destructive-soft text-[10px] text-destructive"
                          >
                            <AlertTriangle className="mr-1 size-2.5" />
                            Escalated: {c.escalatedToRoles.join(", ")}
                          </Badge>
                        )}
                      </div>
                      {c.photoDataUrl && (
                        <img
                          src={c.photoDataUrl}
                          alt={`Evidence for ${c.subject}`}
                          className="mt-1 h-16 w-24 rounded-lg border border-border object-cover"
                        />
                      )}
                      {c.resolutionNote && (
                        <p className="text-[11px] font-semibold text-success">
                          Resolution: {c.resolutionNote}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
