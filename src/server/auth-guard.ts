import { redirect } from "next/navigation";
import { auth } from "@/auth";

/** ใช้ในทุก layout และทุก server action ไม่พึ่ง proxy อย่างเดียว */
// ฟังก์ชันสำหรับตรวจสอบว่าผู้ใช้ล็อกอินแล้วหรือไม่ หากยังไม่ล็อกอินจะ redirect ไปหน้า /login
export async function requireUser() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session.user;
}
