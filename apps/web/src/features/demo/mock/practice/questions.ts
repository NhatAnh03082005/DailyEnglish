import type { Exam } from "../types";

export type Skill = "reading" | "listening";
export type Question = {
  prompt: string;
  choices: [string, string, string, string];
  correct: number;
  explanation: string;
  word: string;
  context?: string;
};

const toeicReading: Question[] = [
  { prompt: "Employees will be _____ for approved travel expenses.", choices: ["reimbursed", "reimburse", "reimbursing", "reimbursement"], correct: 0, explanation: "Sau ‘will be’, dùng quá khứ phân từ để tạo câu bị động.", word: "reimburse" },
  { prompt: "Please check the _____ before booking your return flight.", choices: ["venue", "itinerary", "acquisition", "policy"], correct: 1, explanation: "‘Itinerary’ là lịch trình chuyến đi.", word: "itinerary" },
  { prompt: "The conference _____ is within walking distance of the hotel.", choices: ["itinerary", "reimbursement", "venue", "candidate"], correct: 2, explanation: "Từ ‘venue’ chỉ địa điểm tổ chức hội nghị.", word: "venue" },
  { prompt: "The new policy will take effect _____ Monday.", choices: ["at", "over", "under", "on"], correct: 3, explanation: "Dùng ‘on’ trước ngày cụ thể trong tuần.", word: "effective" },
  { prompt: "Please send the updated report to all _____ clients.", choices: ["prospectively", "prospective", "prospect", "prospects"], correct: 1, explanation: "Cần tính từ ‘prospective’ để bổ nghĩa cho ‘clients’.", word: "prospective" },
];

const ieltsReading: Question[] = [
  { context: "Urban farms can supply fresh produce close to consumers. Researchers are testing whether the farms can operate profitably throughout the year.", prompt: "What are researchers investigating?", choices: ["The economic viability of urban farms", "The cost of importing tractors", "The history of urban markets", "The effect of tariffs on consumers"], correct: 0, explanation: "‘Operate profitably’ nói về tính khả thi kinh tế.", word: "viability" },
  { context: "Native plants support a range of insects, which in turn provide food for birds.", prompt: "What is the benefit of native plants?", choices: ["Lower temperatures", "Greater biodiversity", "Fewer insects", "Reduced rainfall"], correct: 1, explanation: "Đoạn văn mô tả cách nhiều loài hỗ trợ lẫn nhau.", word: "biodiversity" },
  { context: "A sustainable transport network can meet residents’ needs while reducing long-term environmental costs.", prompt: "What does the author emphasise?", choices: ["Ticket prices", "Current fuel shortages", "Long-term environmental impact", "Reducing population"], correct: 2, explanation: "‘Long-term environmental costs’ là điểm tác giả nhấn mạnh.", word: "sustainable" },
];

function listening(exam: Exam): Question[] {
  return [
    { context: exam === "toeic" ? "Good morning. Our workshop will take place at the Riverside Hotel on Friday. Please arrive at nine." : "The field trip begins on Friday at the Riverside Hotel. The group will gather at nine.", prompt: "When should participants arrive?", choices: ["At eight", "At nine", "At ten", "At eleven"], correct: 1, explanation: "Người nói nhắc đến ‘at nine’.", word: exam === "toeic" ? "venue" : "viability" },
    { context: "Please bring a notebook. You can collect lunch in the main hall after the morning talk.", prompt: "What should participants bring?", choices: ["A notebook", "A lunch box", "A map", "A ticket"], correct: 0, explanation: "‘Please bring a notebook’ là yêu cầu trực tiếp.", word: exam === "toeic" ? "itinerary" : "sustainable" },
    { context: "The last session will finish at four. The bus will leave fifteen minutes later.", prompt: "What time does the bus leave?", choices: ["3:45", "4:00", "4:15", "4:30"], correct: 2, explanation: "Phiên cuối kết thúc lúc 4 giờ, xe rời đi sau 15 phút, tức 4:15.", word: exam === "toeic" ? "itinerary" : "unprecedented" },
  ];
}

export function questionsFor(exam: Exam, skill: Skill): Question[] {
  return skill === "listening" ? listening(exam) : exam === "toeic" ? toeicReading : ieltsReading;
}
