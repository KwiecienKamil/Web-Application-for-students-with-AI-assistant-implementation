const express = require("express");
const nodemailer = require("nodemailer");
const cron = require("node-cron");
const db = require("../../config/mysql");

const router = express.Router();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

router.post("/send-reminder", (req, res) => {
  const { to, subject, message } = req.body;

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to,
    subject,
    text: message,
  };

  transporter.sendMail(mailOptions, (err) => {
    if (err) {
      console.error("Błąd przy wysyłaniu maila:", err);
      return res.status(500).json({ error: "Nie udało się wysłać maila" });
    }
    return res.status(200).json({ message: "Email wysłany pomyślnie" });
  });
});

const startExamReminderCron = () => {
  cron.schedule("0 5 * * *", () => {
    const today = new Date();
    const oneWeekLater = new Date();
    oneWeekLater.setDate(today.getDate() + 7);

    const formattedDate = oneWeekLater.toISOString().split("T")[0];

    const query = `
    SELECT exams.*, users.email, users.name
    FROM exams
    JOIN users ON exams.user_id = users.google_id
    WHERE DATE(exams.date) = ?
  `;

    db.query(query, [formattedDate], (err, results) => {
      if (err) {
        console.error("Błąd przy pobieraniu egzaminów:", err);
        return;
      }

      if (results.length === 0) {
        return;
      }

      results.forEach((exam) => {
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: exam.email,
          subject: `Przypomnienie: egzamin z ${exam.subject} za 7 dni!`,
          text: `Cześć ${
            exam.name || "Student"
          }!\n\nMasz zaplanowany egzamin z przedmiotu "${exam.subject}" w dniu ${
            exam.date
          } (termin: ${
            exam.term
          }).\n\nPowodzenia i nie zapomnij się przygotować!\n\nZespół Ogarnijto.org`,
        };

        transporter.sendMail(mailOptions, (sendErr) => {
          if (sendErr) {
            console.error(`Nie udało się wysłać maila do ${exam.email}:`, sendErr);
          } else {
            console.log(`Przypomnienie wysłane do ${exam.email}`);
          }
        });
      });
    });
  });
};

module.exports = { router, startExamReminderCron };