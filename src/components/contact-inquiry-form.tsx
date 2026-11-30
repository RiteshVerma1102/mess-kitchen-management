import { useState, type FormEvent } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";
import { toast } from "sonner";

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
import { getFirebaseDb } from "@/lib/firebase";
import { trackNonPiiEvent } from "@/lib/public-analytics";

export function ContactInquiryForm({ compact = false }: { compact?: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [institution, setInstitution] = useState("");
  const [phone, setPhone] = useState("");
  const [studentCount, setStudentCount] = useState("250");
  const [topic, setTopic] = useState("campus_pilot");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanInstitution = institution.trim();
    const cleanMessage = message.trim();
    const cleanPhone = phone.trim();
    const countNum = Math.max(0, Math.min(50000, Math.round(Number(studentCount) || 0)));

    if (cleanName.length < 2) {
      setErrorMsg("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Please enter a valid institutional or personal email address.");
      return;
    }
    if (cleanInstitution.length < 2) {
      setErrorMsg("Please enter your college, hostel, or mess name.");
      return;
    }
    if (cleanMessage.length < 10) {
      setErrorMsg("Please share at least 10 characters about your dining hall or question.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const db = getFirebaseDb();
      const docRef = await addDoc(collection(db, "contactInquiries"), {
        name: cleanName.slice(0, 120),
        email: cleanEmail.slice(0, 160),
        institution: cleanInstitution.slice(0, 140),
        phone: cleanPhone.slice(0, 24),
        studentCount: countNum,
        topic,
        message: cleanMessage.slice(0, 1500),
        createdAt: serverTimestamp(),
      });
      trackNonPiiEvent("contact_inquiry_submitted");
      setSubmittedRef(docRef.id);
      toast.success("Inquiry saved to Firestore! Ritesh Kumar's team will respond shortly.");
      setName("");
      setEmail("");
      setInstitution("");
      setPhone("");
      setMessage("");
    } catch (err) {
      const msg =
        err instanceof Error && err.message.toLowerCase().includes("permission")
          ? "Could not save inquiry due to database rules. Please email vermaritesh24106867@gmail.com directly; your form text has been kept."
          : "Network or Firestore write failed. Your entered message was preserved so you can retry.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-primary" />
        <h3 className="mt-3 font-display text-xl font-bold text-foreground">
          Thank you — Inquiry Saved
        </h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Reference ID:{" "}
          <span className="font-mono font-semibold text-foreground">{submittedRef}</span>
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          We received your campus inquiry in Firestore. For urgent hostel onboarding, write to{" "}
          <a
            href="mailto:vermaritesh24106867@gmail.com"
            className="font-semibold text-primary underline hover:text-primary/80"
          >
            vermaritesh24106867@gmail.com
          </a>
          .
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-4 min-h-[44px] rounded-full"
          onClick={() => setSubmittedRef(null)}
        >
          Send another inquiry
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          {errorMsg}
        </div>
      )}

      <div className={`grid gap-4 ${compact ? "sm:grid-cols-2" : "md:grid-cols-2"}`}>
        <div className="space-y-1.5">
          <Label htmlFor="contact-name">Full Name *</Label>
          <Input
            id="contact-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Dr. Arvind Sharma / Mess Secretary"
            className="min-h-[44px]"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-email">Work / Hostel Email *</Label>
          <Input
            id="contact-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="mess.warden@campus.edu.in"
            className="min-h-[44px]"
            required
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="contact-inst">College / Hostel Name *</Label>
          <Input
            id="contact-inst"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder="e.g. Nilgiri Hostel, IIT Campus"
            className="min-h-[44px]"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-diners">Estimated Diners</Label>
          <Input
            id="contact-diners"
            type="number"
            min={0}
            max={50000}
            value={studentCount}
            onChange={(e) => setStudentCount(e.target.value)}
            placeholder="250"
            className="min-h-[44px]"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="contact-phone">Phone / WhatsApp (Optional)</Label>
          <Input
            id="contact-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="min-h-[44px]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-topic">Inquiry Topic</Label>
          <Select value={topic} onValueChange={setTopic}>
            <SelectTrigger id="contact-topic" className="min-h-[44px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="campus_pilot">2-Week Hostel Pilot (20–30 students)</SelectItem>
              <SelectItem value="pricing_demo">Pricing &amp; Live Demo Walkthrough</SelectItem>
              <SelectItem value="upi_billing">Student Billing &amp; UPI Setup</SelectItem>
              <SelectItem value="support">Technical Support / Security Review</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contact-message">How can we help your dining hall? *</Label>
        <Textarea
          id="contact-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your daily plate count, number of dining halls, or questions..."
          rows={compact ? 3 : 4}
          required
        />
      </div>

      <Button
        type="submit"
        disabled={submitting}
        className="min-h-[44px] w-full rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground hover:bg-primary/90 sm:w-auto"
      >
        {submitting ? (
          <>
            <LoaderCircle className="mr-2 size-4 animate-spin" />
            Saving inquiry...
          </>
        ) : (
          <>
            <Send className="mr-2 size-4" />
            Send Inquiry to FoodFlow
          </>
        )}
      </Button>
    </form>
  );
}
