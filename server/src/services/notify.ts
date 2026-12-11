import { Notification } from "../models/Support";
import { User } from "../models/User";
import { sendMail } from "./mail";

export interface NotifyInput {
  type: string;
  title: string;
  body: string;
  link?: string;
  email?: {
    subject: string;
    lines: string[];
    cta?: { label: string; href: string };
  };
}

export async function notify(userId: string, input: NotifyInput): Promise<void> {
  await Notification.create({
    userId,
    type: input.type,
    title: input.title,
    body: input.body,
    link: input.link,
  });

  if (input.email) {
    const user = await User.findById(userId);
    if (user?.email) {
      await sendMail({
        to: user.email,
        subject: input.email.subject,
        title: input.title,
        lines: input.email.lines,
        cta: input.email.cta,
      });
    }
  }
}
