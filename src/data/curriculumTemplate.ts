import type { QuestionKind } from '../types';

export type CurriculumOwner = 'Quân' | 'Khoa' | 'Giao';
export type LessonContentStatus = 'ready' | 'draft';

export interface QuestionSlotTemplate {
  order: number;
  kind: QuestionKind;
  tag: string;
}

export interface LessonTemplate {
  index: number;
  id: string;
  /** Chặng 1..26 (mỗi chặng gồm 3 bài liên tiếp + 1 mốc Nhìn lại) */
  stage: number;
  stageLessonOrder: 1 | 2 | 3;
  topic: string;
  book: string;
  /** Mã nguyên tắc từ kênh @KinhThanhUngDung (khác với số đoạn Kinh Thánh) */
  principleCode: string;
  owner: CurriculumOwner;
  ownerEmail?: string | null;
  /** ISO YYYY-MM-DD dùng để kiểm tra mở khóa theo ngày */
  unlockDate: string;
  unlockDateDisplay: string;
  /** Điền khi đã đối chiếu video để lấy đúng đoạn KT trên bible.helloao.org */
  chapterId: string | null;
  passageRef: string | null;
  videoId: string;
  youtubeId: string | null;
  youtubeUrl: string | null;
  vttPath: string | null;
  status: LessonContentStatus;
  studyQuestionSlots: QuestionSlotTemplate[];
  videoQuestionSlots: QuestionSlotTemplate[];
}

export interface RewindCheckpointTemplate {
  stage: number;
  id: string;
  title: string;
  afterLessonIndex: number;
  lessonIds: string[];
  topics: string[];
  unlockDate: string;
  unlockDateDisplay: string;
  status: LessonContentStatus;
}

export const CURRICULUM_SOURCE_CHANNEL = 'https://www.youtube.com/@KinhThanhUngDung';

export const CURRICULUM_TOTAL_LESSONS = 78;
export const CURRICULUM_TOTAL_STAGES = 26;

export const CURRICULUM_LESSONS: LessonTemplate[] = [
  {
    "index": 1,
    "id": "lesson-dia-vi-moi",
    "stage": 1,
    "stageLessonOrder": 1,
    "topic": "Địa Vị Mới",
    "book": "Rô-ma",
    "principleCode": "NT10",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-01-04",
    "unlockDateDisplay": "04/01/2027",
    "chapterId": "rom-6",
    "passageRef": "Rô-ma 6",
    "videoId": "vid-rom-10",
    "youtubeId": "9RU98lyPmSQ",
    "youtubeUrl": "https://youtu.be/9RU98lyPmSQ",
    "vttPath": "/data/subtitles/9RU98lyPmSQ.vi.vtt",
    "status": "ready",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 2,
    "id": "lesson-giao-uoc-moi",
    "stage": 1,
    "stageLessonOrder": 2,
    "topic": "Giao Ước Mới",
    "book": "Hê-bơ-rơ",
    "principleCode": "NT13",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-01-07",
    "unlockDateDisplay": "07/01/2027",
    "chapterId": "heb-8",
    "passageRef": "Hê-bơ-rơ 8",
    "videoId": "vid-heb-13",
    "youtubeId": "rPXNc5JI6KY",
    "youtubeUrl": "https://youtu.be/rPXNc5JI6KY",
    "vttPath": "/data/subtitles/rPXNc5JI6KY.vi.vtt",
    "status": "ready",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 3,
    "id": "lesson-song-doi-moi",
    "stage": 1,
    "stageLessonOrder": 3,
    "topic": "Sống Đổi Mới",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT13",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-01-08",
    "unlockDateDisplay": "08/01/2027",
    "chapterId": "1co-6",
    "passageRef": "I Cô-rinh-tô 6",
    "videoId": "vid-1co-13",
    "youtubeId": "Oib5sVxEyYs",
    "youtubeUrl": "https://youtu.be/Oib5sVxEyYs",
    "vttPath": "/data/subtitles/Oib5sVxEyYs.vi.vtt",
    "status": "ready",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 4,
    "id": "lesson-04-luk-nt49",
    "stage": 2,
    "stageLessonOrder": 1,
    "topic": "Đức Chúa Trời Toàn Trị",
    "book": "Lu-ca",
    "principleCode": "NT49",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-01-11",
    "unlockDateDisplay": "11/01/2027",
    "chapterId": "luk-22",
    "passageRef": "Lu-ca 22",
    "videoId": "vid-04-luk-nt49",
    "youtubeId": "X83wKEcEwQE",
    "youtubeUrl": "https://youtu.be/X83wKEcEwQE",
    "vttPath": "/data/subtitles/X83wKEcEwQE.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 5,
    "id": "lesson-05-act-nt23",
    "stage": 2,
    "stageLessonOrder": 2,
    "topic": "Đức Chúa Trời Toàn Trị",
    "book": "Công vụ",
    "principleCode": "NT23",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-01-14",
    "unlockDateDisplay": "14/01/2027",
    "chapterId": "act-12",
    "passageRef": "Công vụ 12",
    "videoId": "vid-05-act-nt23",
    "youtubeId": "TummCDzunxA",
    "youtubeUrl": "https://youtu.be/TummCDzunxA",
    "vttPath": "/data/subtitles/TummCDzunxA.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 6,
    "id": "lesson-06-jhn-nt2",
    "stage": 2,
    "stageLessonOrder": 3,
    "topic": "Đức Chúa Trời Toàn Trị",
    "book": "Giăng",
    "principleCode": "NT2",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-01-15",
    "unlockDateDisplay": "15/01/2027",
    "chapterId": "jhn-1",
    "passageRef": "Giăng 1",
    "videoId": "vid-06-jhn-nt2",
    "youtubeId": "1Lep9EurR4c",
    "youtubeUrl": "https://youtu.be/1Lep9EurR4c",
    "vttPath": "/data/subtitles/1Lep9EurR4c.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 7,
    "id": "lesson-07-jhn-nt6",
    "stage": 3,
    "stageLessonOrder": 1,
    "topic": "Sự Tái Sinh",
    "book": "Giăng",
    "principleCode": "NT6",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-01-18",
    "unlockDateDisplay": "18/01/2027",
    "chapterId": "jhn-3",
    "passageRef": "Giăng 3",
    "videoId": "vid-07-jhn-nt6",
    "youtubeId": "I52oRCVqPfo",
    "youtubeUrl": "https://youtu.be/I52oRCVqPfo",
    "vttPath": "/data/subtitles/I52oRCVqPfo.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 8,
    "id": "lesson-08-jhn-nt22",
    "stage": 3,
    "stageLessonOrder": 2,
    "topic": "Sự An Ninh",
    "book": "Giăng",
    "principleCode": "NT22",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-01-21",
    "unlockDateDisplay": "21/01/2027",
    "chapterId": "jhn-10",
    "passageRef": "Giăng 10",
    "videoId": "vid-08-jhn-nt22",
    "youtubeId": "KUcQnxLhgDM",
    "youtubeUrl": "https://youtu.be/KUcQnxLhgDM",
    "vttPath": "/data/subtitles/KUcQnxLhgDM.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 9,
    "id": "lesson-09-rom-nt16",
    "stage": 3,
    "stageLessonOrder": 3,
    "topic": "Sự An Ninh",
    "book": "Rô-ma",
    "principleCode": "NT16",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-01-22",
    "unlockDateDisplay": "22/01/2027",
    "chapterId": "rom-8",
    "passageRef": "Rô-ma 8",
    "videoId": "vid-09-rom-nt16",
    "youtubeId": "IZhe4pHJSi4",
    "youtubeUrl": "https://youtu.be/IZhe4pHJSi4",
    "vttPath": "/data/subtitles/IZhe4pHJSi4.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 10,
    "id": "lesson-10-mat-nt20",
    "stage": 4,
    "stageLessonOrder": 1,
    "topic": "Đức Tin Sống",
    "book": "Ma-thi-ơ",
    "principleCode": "NT20",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-01-25",
    "unlockDateDisplay": "25/01/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-10-mat-nt20",
    "youtubeId": "EdnBqhLTfQ4",
    "youtubeUrl": "https://youtu.be/EdnBqhLTfQ4",
    "vttPath": "/data/subtitles/EdnBqhLTfQ4.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 11,
    "id": "lesson-11-mat-nt42",
    "stage": 4,
    "stageLessonOrder": 2,
    "topic": "Đức Tin Sống",
    "book": "Ma-thi-ơ",
    "principleCode": "NT42",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-01-28",
    "unlockDateDisplay": "28/01/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-11-mat-nt42",
    "youtubeId": "5krgkse3ejQ",
    "youtubeUrl": "https://youtu.be/5krgkse3ejQ",
    "vttPath": "/data/subtitles/5krgkse3ejQ.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 12,
    "id": "lesson-12-2co-nt7",
    "stage": 4,
    "stageLessonOrder": 3,
    "topic": "Sự Bền Đổ",
    "book": "II Cô-rinh-tô",
    "principleCode": "NT7",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-01-29",
    "unlockDateDisplay": "29/01/2027",
    "chapterId": "2co-4",
    "passageRef": "II Cô-rinh-tô 4",
    "videoId": "vid-12-2co-nt7",
    "youtubeId": "CtzBJ9vOXDY",
    "youtubeUrl": "https://youtu.be/CtzBJ9vOXDY",
    "vttPath": "/data/subtitles/CtzBJ9vOXDY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 13,
    "id": "lesson-13-luk-nt30",
    "stage": 5,
    "stageLessonOrder": 1,
    "topic": "Sự Ăn Năn",
    "book": "Lu-ca",
    "principleCode": "NT30",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-02-15",
    "unlockDateDisplay": "15/02/2027",
    "chapterId": "luk-12",
    "passageRef": "Lu-ca 12",
    "videoId": "vid-13-luk-nt30",
    "youtubeId": "FDBIeixvD4o",
    "youtubeUrl": "https://youtu.be/FDBIeixvD4o",
    "vttPath": "/data/subtitles/FDBIeixvD4o.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 14,
    "id": "lesson-14-mrk-nt4",
    "stage": 5,
    "stageLessonOrder": 2,
    "topic": "Sự Biến Đổi",
    "book": "Mác",
    "principleCode": "NT4",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-02-18",
    "unlockDateDisplay": "18/02/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-14-mrk-nt4",
    "youtubeId": "7CewSozmRxA",
    "youtubeUrl": "https://youtu.be/7CewSozmRxA",
    "vttPath": "/data/subtitles/7CewSozmRxA.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 15,
    "id": "lesson-15-eph-nt10",
    "stage": 5,
    "stageLessonOrder": 3,
    "topic": "Bước Đi Cách Xứng Đáng",
    "book": "Ê-phê-sô",
    "principleCode": "NT10",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-02-19",
    "unlockDateDisplay": "19/02/2027",
    "chapterId": "eph-4",
    "passageRef": "Ê-phê-sô 4",
    "videoId": "vid-15-eph-nt10",
    "youtubeId": "kQV7aWD_5xk",
    "youtubeUrl": "https://youtu.be/kQV7aWD_5xk",
    "vttPath": "/data/subtitles/kQV7aWD_5xk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 16,
    "id": "lesson-16-eph-nt11",
    "stage": 6,
    "stageLessonOrder": 1,
    "topic": "Bước Đi Cách Xứng Đáng",
    "book": "Ê-phê-sô",
    "principleCode": "NT11",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-02-22",
    "unlockDateDisplay": "22/02/2027",
    "chapterId": "eph-4",
    "passageRef": "Ê-phê-sô 4",
    "videoId": "vid-16-eph-nt11",
    "youtubeId": "vgf23axA3Mk",
    "youtubeUrl": "https://youtu.be/vgf23axA3Mk",
    "vttPath": "/data/subtitles/vgf23axA3Mk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 17,
    "id": "lesson-17-eph-nt12",
    "stage": 6,
    "stageLessonOrder": 2,
    "topic": "Bước Đi Cách Xứng Đáng",
    "book": "Ê-phê-sô",
    "principleCode": "NT12",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-02-25",
    "unlockDateDisplay": "25/02/2027",
    "chapterId": "eph-5",
    "passageRef": "Ê-phê-sô 5",
    "videoId": "vid-17-eph-nt12",
    "youtubeId": "vL9CdirSLi0",
    "youtubeUrl": "https://youtu.be/vL9CdirSLi0",
    "vttPath": "/data/subtitles/vL9CdirSLi0.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 18,
    "id": "lesson-18-eph-nt13",
    "stage": 6,
    "stageLessonOrder": 3,
    "topic": "Bước Đi Cách Xứng Đáng",
    "book": "Ê-phê-sô",
    "principleCode": "NT13",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-02-26",
    "unlockDateDisplay": "26/02/2027",
    "chapterId": "eph-5",
    "passageRef": "Ê-phê-sô 5",
    "videoId": "vid-18-eph-nt13",
    "youtubeId": "nizwOCyIn4Y",
    "youtubeUrl": "https://youtu.be/nizwOCyIn4Y",
    "vttPath": "/data/subtitles/nizwOCyIn4Y.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 19,
    "id": "lesson-19-rom-nt9",
    "stage": 7,
    "stageLessonOrder": 1,
    "topic": "Ân Điển",
    "book": "Rô-ma",
    "principleCode": "NT9",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-03-01",
    "unlockDateDisplay": "01/03/2027",
    "chapterId": "rom-5",
    "passageRef": "Rô-ma 5",
    "videoId": "vid-19-rom-nt9",
    "youtubeId": "QUrhVKkjqaE",
    "youtubeUrl": "https://youtu.be/QUrhVKkjqaE",
    "vttPath": "/data/subtitles/QUrhVKkjqaE.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 20,
    "id": "lesson-20-rom-nt18",
    "stage": 7,
    "stageLessonOrder": 2,
    "topic": "Ân Điển",
    "book": "Rô-ma",
    "principleCode": "NT18",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-03-04",
    "unlockDateDisplay": "04/03/2027",
    "chapterId": "rom-9",
    "passageRef": "Rô-ma 9",
    "videoId": "vid-20-rom-nt18",
    "youtubeId": "cBrb_lr5H5Y",
    "youtubeUrl": "https://youtu.be/cBrb_lr5H5Y",
    "vttPath": "/data/subtitles/cBrb_lr5H5Y.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 21,
    "id": "lesson-21-rom-nt19",
    "stage": 7,
    "stageLessonOrder": 3,
    "topic": "Ân Điển",
    "book": "Rô-ma",
    "principleCode": "NT19",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-03-05",
    "unlockDateDisplay": "05/03/2027",
    "chapterId": "rom-9",
    "passageRef": "Rô-ma 9",
    "videoId": "vid-21-rom-nt19",
    "youtubeId": "F4VaijsmQCk",
    "youtubeUrl": "https://youtu.be/F4VaijsmQCk",
    "vttPath": "/data/subtitles/F4VaijsmQCk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 22,
    "id": "lesson-22-1co-nt1",
    "stage": 8,
    "stageLessonOrder": 1,
    "topic": "Ân Điển",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT1",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-03-08",
    "unlockDateDisplay": "08/03/2027",
    "chapterId": "1co-1",
    "passageRef": "I Cô-rinh-tô 1",
    "videoId": "vid-22-1co-nt1",
    "youtubeId": "tSJaOIORfUk",
    "youtubeUrl": "https://youtu.be/tSJaOIORfUk",
    "vttPath": "/data/subtitles/tSJaOIORfUk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 23,
    "id": "lesson-23-1co-nt4",
    "stage": 8,
    "stageLessonOrder": 2,
    "topic": "Sự Đáp Ứng",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT4",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-03-11",
    "unlockDateDisplay": "11/03/2027",
    "chapterId": "1co-1",
    "passageRef": "I Cô-rinh-tô 1",
    "videoId": "vid-23-1co-nt4",
    "youtubeId": "7jrqjLOQo1g",
    "youtubeUrl": "https://youtu.be/7jrqjLOQo1g",
    "vttPath": "/data/subtitles/7jrqjLOQo1g.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 24,
    "id": "lesson-24-eph-nt8",
    "stage": 8,
    "stageLessonOrder": 3,
    "topic": "Sự Đáp Ứng",
    "book": "Ê-phê-sô",
    "principleCode": "NT8",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-03-12",
    "unlockDateDisplay": "12/03/2027",
    "chapterId": "eph-4",
    "passageRef": "Ê-phê-sô 4",
    "videoId": "vid-24-eph-nt8",
    "youtubeId": "Qm1verbwXZw",
    "youtubeUrl": "https://youtu.be/Qm1verbwXZw",
    "vttPath": "/data/subtitles/Qm1verbwXZw.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 25,
    "id": "lesson-25-act-nt13",
    "stage": 9,
    "stageLessonOrder": 1,
    "topic": "Sự Bắt Bớ",
    "book": "Công vụ",
    "principleCode": "NT13",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-03-15",
    "unlockDateDisplay": "15/03/2027",
    "chapterId": "act-6",
    "passageRef": "Công vụ 6",
    "videoId": "vid-25-act-nt13",
    "youtubeId": "JlOzmjoZi44",
    "youtubeUrl": "https://youtu.be/JlOzmjoZi44",
    "vttPath": "/data/subtitles/JlOzmjoZi44.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 26,
    "id": "lesson-26-mat-nt12",
    "stage": 9,
    "stageLessonOrder": 2,
    "topic": "Yêu Như Chúa Yêu",
    "book": "Ma-thi-ơ",
    "principleCode": "NT12",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-03-18",
    "unlockDateDisplay": "18/03/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-26-mat-nt12",
    "youtubeId": "CjYjA5BYsWk",
    "youtubeUrl": "https://youtu.be/CjYjA5BYsWk",
    "vttPath": "/data/subtitles/CjYjA5BYsWk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 27,
    "id": "lesson-27-luk-nt17",
    "stage": 9,
    "stageLessonOrder": 3,
    "topic": "Sự Thương Xót",
    "book": "Lu-ca",
    "principleCode": "NT17",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-03-19",
    "unlockDateDisplay": "19/03/2027",
    "chapterId": "luk-9",
    "passageRef": "Lu-ca 9",
    "videoId": "vid-27-luk-nt17",
    "youtubeId": "BIV24XewfcY",
    "youtubeUrl": "https://youtu.be/BIV24XewfcY",
    "vttPath": "/data/subtitles/BIV24XewfcY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 28,
    "id": "lesson-28-jas-nt10",
    "stage": 10,
    "stageLessonOrder": 1,
    "topic": "Sự Khiêm Nhường",
    "book": "Gia-cơ",
    "principleCode": "NT10",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-03-22",
    "unlockDateDisplay": "22/03/2027",
    "chapterId": "jas-4",
    "passageRef": "Gia-cơ 4",
    "videoId": "vid-28-jas-nt10",
    "youtubeId": "JeSyzDUjk4o",
    "youtubeUrl": "https://youtu.be/JeSyzDUjk4o",
    "vttPath": "/data/subtitles/JeSyzDUjk4o.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 29,
    "id": "lesson-29-mat-nt14",
    "stage": 10,
    "stageLessonOrder": 2,
    "topic": "Động Cơ Thuần Khiết",
    "book": "Ma-thi-ơ",
    "principleCode": "NT14",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-03-25",
    "unlockDateDisplay": "25/03/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-29-mat-nt14",
    "youtubeId": "6T9l_l4OyU0",
    "youtubeUrl": "https://youtu.be/6T9l_l4OyU0",
    "vttPath": "/data/subtitles/6T9l_l4OyU0.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 30,
    "id": "lesson-30-mrk-nt15",
    "stage": 10,
    "stageLessonOrder": 3,
    "topic": "Động Cơ Thuần Khiết",
    "book": "Mác",
    "principleCode": "NT15",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-03-26",
    "unlockDateDisplay": "26/03/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-30-mrk-nt15",
    "youtubeId": "_LHDPEy5y3A",
    "youtubeUrl": "https://youtu.be/_LHDPEy5y3A",
    "vttPath": "/data/subtitles/_LHDPEy5y3A.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 31,
    "id": "lesson-31-luk-nt21",
    "stage": 11,
    "stageLessonOrder": 1,
    "topic": "Sự Quân Bình",
    "book": "Lu-ca",
    "principleCode": "NT21",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-03-29",
    "unlockDateDisplay": "29/03/2027",
    "chapterId": "luk-10",
    "passageRef": "Lu-ca 10",
    "videoId": "vid-31-luk-nt21",
    "youtubeId": "Yxgr3OCApHc",
    "youtubeUrl": "https://youtu.be/Yxgr3OCApHc",
    "vttPath": "/data/subtitles/Yxgr3OCApHc.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 32,
    "id": "lesson-32-luk-nt29",
    "stage": 11,
    "stageLessonOrder": 2,
    "topic": "Sự Quân Bình",
    "book": "Lu-ca",
    "principleCode": "NT29",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-04-01",
    "unlockDateDisplay": "01/04/2027",
    "chapterId": "luk-12",
    "passageRef": "Lu-ca 12",
    "videoId": "vid-32-luk-nt29",
    "youtubeId": "82V4N7wNx0I",
    "youtubeUrl": "https://youtu.be/82V4N7wNx0I",
    "vttPath": "/data/subtitles/82V4N7wNx0I.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 33,
    "id": "lesson-33-act-nt1",
    "stage": 11,
    "stageLessonOrder": 3,
    "topic": "Sự Quân Bình",
    "book": "Công vụ",
    "principleCode": "NT1",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-04-02",
    "unlockDateDisplay": "02/04/2027",
    "chapterId": "act-1",
    "passageRef": "Công vụ 1",
    "videoId": "vid-33-act-nt1",
    "youtubeId": "LzFhEWyyrWM",
    "youtubeUrl": "https://youtu.be/LzFhEWyyrWM",
    "vttPath": "/data/subtitles/LzFhEWyyrWM.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 34,
    "id": "lesson-34-1pe-nt8",
    "stage": 12,
    "stageLessonOrder": 1,
    "topic": "Hôn Nhân",
    "book": "I Phi-e-rơ",
    "principleCode": "NT8",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-04-05",
    "unlockDateDisplay": "05/04/2027",
    "chapterId": "1pe-3",
    "passageRef": "I Phi-e-rơ 3",
    "videoId": "vid-34-1pe-nt8",
    "youtubeId": "PImn78C3Fgk",
    "youtubeUrl": "https://youtu.be/PImn78C3Fgk",
    "vttPath": "/data/subtitles/PImn78C3Fgk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 35,
    "id": "lesson-35-1co-nt15",
    "stage": 12,
    "stageLessonOrder": 2,
    "topic": "Hôn Nhân",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT15",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-04-08",
    "unlockDateDisplay": "08/04/2027",
    "chapterId": "1co-7",
    "passageRef": "I Cô-rinh-tô 7",
    "videoId": "vid-35-1co-nt15",
    "youtubeId": "enlAAxYH-10",
    "youtubeUrl": "https://youtu.be/enlAAxYH-10",
    "vttPath": "/data/subtitles/enlAAxYH-10.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 36,
    "id": "lesson-36-act-nt34",
    "stage": 12,
    "stageLessonOrder": 3,
    "topic": "Hôn Nhân",
    "book": "Công vụ",
    "principleCode": "NT34",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-04-09",
    "unlockDateDisplay": "09/04/2027",
    "chapterId": "act-18",
    "passageRef": "Công vụ 18",
    "videoId": "vid-36-act-nt34",
    "youtubeId": "z5WV1CvUSgU",
    "youtubeUrl": "https://youtu.be/z5WV1CvUSgU",
    "vttPath": "/data/subtitles/z5WV1CvUSgU.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 37,
    "id": "lesson-37-1th-nt8",
    "stage": 13,
    "stageLessonOrder": 1,
    "topic": "Công Việc",
    "book": "I Tê-sa-lô-ni-ca",
    "principleCode": "NT8",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-04-12",
    "unlockDateDisplay": "12/04/2027",
    "chapterId": "1th-4",
    "passageRef": "I Tê-sa-lô-ni-ca 4",
    "videoId": "vid-37-1th-nt8",
    "youtubeId": "mnnQ44Kvchg",
    "youtubeUrl": "https://youtu.be/mnnQ44Kvchg",
    "vttPath": "/data/subtitles/mnnQ44Kvchg.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 38,
    "id": "lesson-38-mat-nt16",
    "stage": 13,
    "stageLessonOrder": 2,
    "topic": "Sự Ưu Tiên",
    "book": "Ma-thi-ơ",
    "principleCode": "NT16",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-04-15",
    "unlockDateDisplay": "15/04/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-38-mat-nt16",
    "youtubeId": "CJ63kCI_cJs",
    "youtubeUrl": "https://youtu.be/CJ63kCI_cJs",
    "vttPath": "/data/subtitles/CJ63kCI_cJs.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 39,
    "id": "lesson-39-php-nt7",
    "stage": 13,
    "stageLessonOrder": 3,
    "topic": "Sự Sáng",
    "book": "Phi-líp",
    "principleCode": "NT7",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-04-16",
    "unlockDateDisplay": "16/04/2027",
    "chapterId": "php-2",
    "passageRef": "Phi-líp 2",
    "videoId": "vid-39-php-nt7",
    "youtubeId": "vVHLZ7IeJgY",
    "youtubeUrl": "https://youtu.be/vVHLZ7IeJgY",
    "vttPath": "/data/subtitles/vVHLZ7IeJgY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 40,
    "id": "lesson-40-mrk-nt17",
    "stage": 14,
    "stageLessonOrder": 1,
    "topic": "Sự Vâng Phục",
    "book": "Mác",
    "principleCode": "NT17",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-04-19",
    "unlockDateDisplay": "19/04/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-40-mrk-nt17",
    "youtubeId": "58VIuasjigs",
    "youtubeUrl": "https://youtu.be/58VIuasjigs",
    "vttPath": "/data/subtitles/58VIuasjigs.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 41,
    "id": "lesson-41-1pe-nt3",
    "stage": 14,
    "stageLessonOrder": 2,
    "topic": "Sự Vâng Phục",
    "book": "I Phi-e-rơ",
    "principleCode": "NT3",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-04-22",
    "unlockDateDisplay": "22/04/2027",
    "chapterId": "1pe-1",
    "passageRef": "I Phi-e-rơ 1",
    "videoId": "vid-41-1pe-nt3",
    "youtubeId": "Rf8IV8g1Rq4",
    "youtubeUrl": "https://youtu.be/Rf8IV8g1Rq4",
    "vttPath": "/data/subtitles/Rf8IV8g1Rq4.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 42,
    "id": "lesson-42-col-nt4",
    "stage": 14,
    "stageLessonOrder": 3,
    "topic": "Sự Vâng Phục",
    "book": "Cô-lô-se",
    "principleCode": "NT4",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-04-23",
    "unlockDateDisplay": "23/04/2027",
    "chapterId": "col-1",
    "passageRef": "Cô-lô-se 1",
    "videoId": "vid-42-col-nt4",
    "youtubeId": "jrFiP9uVff0",
    "youtubeUrl": "https://youtu.be/jrFiP9uVff0",
    "vttPath": "/data/subtitles/jrFiP9uVff0.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 43,
    "id": "lesson-43-luk-nt22",
    "stage": 15,
    "stageLessonOrder": 1,
    "topic": "Lời Cầu Nguyện",
    "book": "Lu-ca",
    "principleCode": "NT22",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-05-03",
    "unlockDateDisplay": "03/05/2027",
    "chapterId": "luk-11",
    "passageRef": "Lu-ca 11",
    "videoId": "vid-43-luk-nt22",
    "youtubeId": "EraA3G92VHY",
    "youtubeUrl": "https://youtu.be/EraA3G92VHY",
    "vttPath": "/data/subtitles/EraA3G92VHY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 44,
    "id": "lesson-44-luk-nt39",
    "stage": 15,
    "stageLessonOrder": 2,
    "topic": "Lời Cầu Nguyện",
    "book": "Lu-ca",
    "principleCode": "NT39",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-05-06",
    "unlockDateDisplay": "06/05/2027",
    "chapterId": "luk-18",
    "passageRef": "Lu-ca 18",
    "videoId": "vid-44-luk-nt39",
    "youtubeId": "f148lJLw1as",
    "youtubeUrl": "https://youtu.be/f148lJLw1as",
    "vttPath": "/data/subtitles/f148lJLw1as.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 45,
    "id": "lesson-45-luk-nt40",
    "stage": 15,
    "stageLessonOrder": 3,
    "topic": "Lời Cầu Nguyện",
    "book": "Lu-ca",
    "principleCode": "NT40",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-05-07",
    "unlockDateDisplay": "07/05/2027",
    "chapterId": "luk-18",
    "passageRef": "Lu-ca 18",
    "videoId": "vid-45-luk-nt40",
    "youtubeId": "8emKiO_vA-w",
    "youtubeUrl": "https://youtu.be/8emKiO_vA-w",
    "vttPath": "/data/subtitles/8emKiO_vA-w.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 46,
    "id": "lesson-46-1jn-nt16",
    "stage": 16,
    "stageLessonOrder": 1,
    "topic": "Lời Cầu Nguyện",
    "book": "I Giăng",
    "principleCode": "NT16",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-05-10",
    "unlockDateDisplay": "10/05/2027",
    "chapterId": "1jn-5",
    "passageRef": "I Giăng 5",
    "videoId": "vid-46-1jn-nt16",
    "youtubeId": "iBRQ-v-Yf4A",
    "youtubeUrl": "https://youtu.be/iBRQ-v-Yf4A",
    "vttPath": "/data/subtitles/iBRQ-v-Yf4A.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 47,
    "id": "lesson-47-jhn-nt15",
    "stage": 16,
    "stageLessonOrder": 2,
    "topic": "Gia Đình",
    "book": "Giăng",
    "principleCode": "NT15",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-05-13",
    "unlockDateDisplay": "13/05/2027",
    "chapterId": "jhn-7",
    "passageRef": "Giăng 7",
    "videoId": "vid-47-jhn-nt15",
    "youtubeId": "jzCQ3kptI8U",
    "youtubeUrl": "https://youtu.be/jzCQ3kptI8U",
    "vttPath": "/data/subtitles/jzCQ3kptI8U.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 48,
    "id": "lesson-48-col-nt8",
    "stage": 16,
    "stageLessonOrder": 3,
    "topic": "Gia Đình",
    "book": "Cô-lô-se",
    "principleCode": "NT8",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-05-14",
    "unlockDateDisplay": "14/05/2027",
    "chapterId": "col-3",
    "passageRef": "Cô-lô-se 3",
    "videoId": "vid-48-col-nt8",
    "youtubeId": "wQtRm26Vbck",
    "youtubeUrl": "https://youtu.be/wQtRm26Vbck",
    "vttPath": "/data/subtitles/wQtRm26Vbck.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 49,
    "id": "lesson-49-mat-nt5",
    "stage": 17,
    "stageLessonOrder": 1,
    "topic": "Sự Cám Dỗ",
    "book": "Ma-thi-ơ",
    "principleCode": "NT5",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-05-17",
    "unlockDateDisplay": "17/05/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-49-mat-nt5",
    "youtubeId": "kV7fQk8KVU8",
    "youtubeUrl": "https://youtu.be/kV7fQk8KVU8",
    "vttPath": "/data/subtitles/kV7fQk8KVU8.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 50,
    "id": "lesson-50-mat-nt10",
    "stage": 17,
    "stageLessonOrder": 2,
    "topic": "Sự Cám Dỗ",
    "book": "Ma-thi-ơ",
    "principleCode": "NT10",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-05-20",
    "unlockDateDisplay": "20/05/2027",
    "chapterId": "mat-5",
    "passageRef": "Ma-thi-ơ 5",
    "videoId": "vid-50-mat-nt10",
    "youtubeId": "MIW7DYU40Ds",
    "youtubeUrl": "https://youtu.be/MIW7DYU40Ds",
    "vttPath": "/data/subtitles/MIW7DYU40Ds.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 51,
    "id": "lesson-51-1co-nt26",
    "stage": 17,
    "stageLessonOrder": 3,
    "topic": "Yêu Thương & Phục Vụ",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT26",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-05-21",
    "unlockDateDisplay": "21/05/2027",
    "chapterId": "1co-12",
    "passageRef": "I Cô-rinh-tô 12",
    "videoId": "vid-51-1co-nt26",
    "youtubeId": "MiNSIHIbU7U",
    "youtubeUrl": "https://youtu.be/MiNSIHIbU7U",
    "vttPath": "/data/subtitles/MiNSIHIbU7U.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 52,
    "id": "lesson-52-1co-nt27",
    "stage": 18,
    "stageLessonOrder": 1,
    "topic": "Yêu Thương & Phục Vụ",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT27",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-05-24",
    "unlockDateDisplay": "24/05/2027",
    "chapterId": "1co-13",
    "passageRef": "I Cô-rinh-tô 13",
    "videoId": "vid-52-1co-nt27",
    "youtubeId": "nsr3DhQGNTI",
    "youtubeUrl": "https://youtu.be/nsr3DhQGNTI",
    "vttPath": "/data/subtitles/nsr3DhQGNTI.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 53,
    "id": "lesson-53-2co-nt19",
    "stage": 18,
    "stageLessonOrder": 2,
    "topic": "Yêu Thương & Phục Vụ",
    "book": "II Cô-rinh-tô",
    "principleCode": "NT19",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-05-27",
    "unlockDateDisplay": "27/05/2027",
    "chapterId": "2co-11",
    "passageRef": "II Cô-rinh-tô 11",
    "videoId": "vid-53-2co-nt19",
    "youtubeId": "aFgp3--a7Tc",
    "youtubeUrl": "https://youtu.be/aFgp3--a7Tc",
    "vttPath": "/data/subtitles/aFgp3--a7Tc.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 54,
    "id": "lesson-54-1pe-nt11",
    "stage": 18,
    "stageLessonOrder": 3,
    "topic": "Yêu Thương & Phục Vụ",
    "book": "I Phi-e-rơ",
    "principleCode": "NT11",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-05-28",
    "unlockDateDisplay": "28/05/2027",
    "chapterId": "1pe-5",
    "passageRef": "I Phi-e-rơ 5",
    "videoId": "vid-54-1pe-nt11",
    "youtubeId": "rzmzTUoy8xY",
    "youtubeUrl": "https://youtu.be/rzmzTUoy8xY",
    "vttPath": "/data/subtitles/rzmzTUoy8xY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 55,
    "id": "lesson-55-mat-nt13",
    "stage": 19,
    "stageLessonOrder": 1,
    "topic": "Yêu Thương & Tha Thứ",
    "book": "Ma-thi-ơ",
    "principleCode": "NT13",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-05-31",
    "unlockDateDisplay": "31/05/2027",
    "chapterId": null,
    "passageRef": null,
    "videoId": "vid-55-mat-nt13",
    "youtubeId": "Gts4u54JRNM",
    "youtubeUrl": "https://youtu.be/Gts4u54JRNM",
    "vttPath": "/data/subtitles/Gts4u54JRNM.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 56,
    "id": "lesson-56-rom-nt24",
    "stage": 19,
    "stageLessonOrder": 2,
    "topic": "Yêu Thương & Tha Thứ",
    "book": "Rô-ma",
    "principleCode": "NT24",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-06-03",
    "unlockDateDisplay": "03/06/2027",
    "chapterId": "rom-12",
    "passageRef": "Rô-ma 12",
    "videoId": "vid-56-rom-nt24",
    "youtubeId": "hAtTnYjqqg0",
    "youtubeUrl": "https://youtu.be/hAtTnYjqqg0",
    "vttPath": "/data/subtitles/hAtTnYjqqg0.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 57,
    "id": "lesson-57-1th-nt11",
    "stage": 19,
    "stageLessonOrder": 3,
    "topic": "Yêu Thương & Tha Thứ",
    "book": "I Tê-sa-lô-ni-ca",
    "principleCode": "NT11",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-06-04",
    "unlockDateDisplay": "04/06/2027",
    "chapterId": "1th-5",
    "passageRef": "I Tê-sa-lô-ni-ca 5",
    "videoId": "vid-57-1th-nt11",
    "youtubeId": "mAUPnL-StKU",
    "youtubeUrl": "https://youtu.be/mAUPnL-StKU",
    "vttPath": "/data/subtitles/mAUPnL-StKU.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 58,
    "id": "lesson-58-1co-nt32",
    "stage": 20,
    "stageLessonOrder": 1,
    "topic": "Sự Ban Cho",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT32",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-06-07",
    "unlockDateDisplay": "07/06/2027",
    "chapterId": "1co-16",
    "passageRef": "I Cô-rinh-tô 16",
    "videoId": "vid-58-1co-nt32",
    "youtubeId": "U8TasZmNuWo",
    "youtubeUrl": "https://youtu.be/U8TasZmNuWo",
    "vttPath": "/data/subtitles/U8TasZmNuWo.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 59,
    "id": "lesson-59-2co-nt13",
    "stage": 20,
    "stageLessonOrder": 2,
    "topic": "Sự Ban Cho",
    "book": "II Cô-rinh-tô",
    "principleCode": "NT13",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-06-10",
    "unlockDateDisplay": "10/06/2027",
    "chapterId": "2co-8",
    "passageRef": "II Cô-rinh-tô 8",
    "videoId": "vid-59-2co-nt13",
    "youtubeId": "gdCLpv9spMQ",
    "youtubeUrl": "https://youtu.be/gdCLpv9spMQ",
    "vttPath": "/data/subtitles/gdCLpv9spMQ.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 60,
    "id": "lesson-60-2co-nt16",
    "stage": 20,
    "stageLessonOrder": 3,
    "topic": "Sự Ban Cho",
    "book": "II Cô-rinh-tô",
    "principleCode": "NT16",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-06-11",
    "unlockDateDisplay": "11/06/2027",
    "chapterId": "2co-9",
    "passageRef": "II Cô-rinh-tô 9",
    "videoId": "vid-60-2co-nt16",
    "youtubeId": "Ai4aFCYEGvc",
    "youtubeUrl": "https://youtu.be/Ai4aFCYEGvc",
    "vttPath": "/data/subtitles/Ai4aFCYEGvc.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 61,
    "id": "lesson-61-2ti-nt8",
    "stage": 21,
    "stageLessonOrder": 1,
    "topic": "Lẽ Thật Từ Kinh Thánh",
    "book": "II Ti-mô-thê",
    "principleCode": "NT8",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-06-14",
    "unlockDateDisplay": "14/06/2027",
    "chapterId": "2ti-3",
    "passageRef": "II Ti-mô-thê 3",
    "videoId": "vid-61-2ti-nt8",
    "youtubeId": "CYeFcdnvFyI",
    "youtubeUrl": "https://youtu.be/CYeFcdnvFyI",
    "vttPath": "/data/subtitles/CYeFcdnvFyI.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 62,
    "id": "lesson-62-col-nt6",
    "stage": 21,
    "stageLessonOrder": 2,
    "topic": "Lẽ Thật Từ Kinh Thánh",
    "book": "Cô-lô-se",
    "principleCode": "NT6",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-06-17",
    "unlockDateDisplay": "17/06/2027",
    "chapterId": "col-2",
    "passageRef": "Cô-lô-se 2",
    "videoId": "vid-62-col-nt6",
    "youtubeId": "JbosmdobTOY",
    "youtubeUrl": "https://youtu.be/JbosmdobTOY",
    "vttPath": "/data/subtitles/JbosmdobTOY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 63,
    "id": "lesson-63-1co-nt6",
    "stage": 21,
    "stageLessonOrder": 3,
    "topic": "Lẽ Thật Từ Kinh Thánh",
    "book": "I Cô-rinh-tô",
    "principleCode": "NT6",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-06-18",
    "unlockDateDisplay": "18/06/2027",
    "chapterId": "1co-2",
    "passageRef": "I Cô-rinh-tô 2",
    "videoId": "vid-63-1co-nt6",
    "youtubeId": "-v47_V-sSxQ",
    "youtubeUrl": "https://youtu.be/-v47_V-sSxQ",
    "vttPath": "/data/subtitles/-v47_V-sSxQ.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 64,
    "id": "lesson-64-1pe-nt4",
    "stage": 22,
    "stageLessonOrder": 1,
    "topic": "Lẽ Thật Từ Kinh Thánh",
    "book": "I Phi-e-rơ",
    "principleCode": "NT4",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-06-21",
    "unlockDateDisplay": "21/06/2027",
    "chapterId": "1pe-2",
    "passageRef": "I Phi-e-rơ 2",
    "videoId": "vid-64-1pe-nt4",
    "youtubeId": "BtNeNFIIBzk",
    "youtubeUrl": "https://youtu.be/BtNeNFIIBzk",
    "vttPath": "/data/subtitles/BtNeNFIIBzk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 65,
    "id": "lesson-65-jas-nt5",
    "stage": 22,
    "stageLessonOrder": 2,
    "topic": "Lẽ Thật Từ Kinh Thánh",
    "book": "Gia-cơ",
    "principleCode": "NT5",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-06-24",
    "unlockDateDisplay": "24/06/2027",
    "chapterId": "jas-1",
    "passageRef": "Gia-cơ 1",
    "videoId": "vid-65-jas-nt5",
    "youtubeId": "Aj7YuY1Z4fM",
    "youtubeUrl": "https://youtu.be/Aj7YuY1Z4fM",
    "vttPath": "/data/subtitles/Aj7YuY1Z4fM.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 66,
    "id": "lesson-66-1ti-nt15",
    "stage": 22,
    "stageLessonOrder": 3,
    "topic": "Kỷ Luật Thuộc Linh",
    "book": "I Ti-mô-thê",
    "principleCode": "NT15",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-06-25",
    "unlockDateDisplay": "25/06/2027",
    "chapterId": "1ti-6",
    "passageRef": "I Ti-mô-thê 6",
    "videoId": "vid-66-1ti-nt15",
    "youtubeId": "j-oqaaanZT4",
    "youtubeUrl": "https://youtu.be/j-oqaaanZT4",
    "vttPath": "/data/subtitles/j-oqaaanZT4.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 67,
    "id": "lesson-67-heb-nt20",
    "stage": 23,
    "stageLessonOrder": 1,
    "topic": "Lòng Thương Xót",
    "book": "Hê-bơ-rơ",
    "principleCode": "NT20",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-06-28",
    "unlockDateDisplay": "28/06/2027",
    "chapterId": "heb-12",
    "passageRef": "Hê-bơ-rơ 12",
    "videoId": "vid-67-heb-nt20",
    "youtubeId": "hvb7DVtvH7c",
    "youtubeUrl": "https://youtu.be/hvb7DVtvH7c",
    "vttPath": "/data/subtitles/hvb7DVtvH7c.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 68,
    "id": "lesson-68-luk-nt35",
    "stage": 23,
    "stageLessonOrder": 2,
    "topic": "Lòng Thương Xót",
    "book": "Lu-ca",
    "principleCode": "NT35",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-07-01",
    "unlockDateDisplay": "01/07/2027",
    "chapterId": "luk-15",
    "passageRef": "Lu-ca 15",
    "videoId": "vid-68-luk-nt35",
    "youtubeId": "N-VPHuerMJk",
    "youtubeUrl": "https://youtu.be/N-VPHuerMJk",
    "vttPath": "/data/subtitles/N-VPHuerMJk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 69,
    "id": "lesson-69-rom-nt17",
    "stage": 23,
    "stageLessonOrder": 3,
    "topic": "Lòng Thương Xót",
    "book": "Rô-ma",
    "principleCode": "NT17",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-07-02",
    "unlockDateDisplay": "02/07/2027",
    "chapterId": "rom-9",
    "passageRef": "Rô-ma 9",
    "videoId": "vid-69-rom-nt17",
    "youtubeId": "DqmUnTUqCKY",
    "youtubeUrl": "https://youtu.be/DqmUnTUqCKY",
    "vttPath": "/data/subtitles/DqmUnTUqCKY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 70,
    "id": "lesson-70-rom-nt15",
    "stage": 24,
    "stageLessonOrder": 1,
    "topic": "Cầu Thay & Tỉnh Thức",
    "book": "Rô-ma",
    "principleCode": "NT15",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-07-05",
    "unlockDateDisplay": "05/07/2027",
    "chapterId": "rom-8",
    "passageRef": "Rô-ma 8",
    "videoId": "vid-70-rom-nt15",
    "youtubeId": "G5Kruz9pbpM",
    "youtubeUrl": "https://youtu.be/G5Kruz9pbpM",
    "vttPath": "/data/subtitles/G5Kruz9pbpM.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 71,
    "id": "lesson-71-rom-nt3",
    "stage": 24,
    "stageLessonOrder": 2,
    "topic": "Cầu Thay & Tỉnh Thức",
    "book": "Rô-ma",
    "principleCode": "NT3",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-07-08",
    "unlockDateDisplay": "08/07/2027",
    "chapterId": "rom-1",
    "passageRef": "Rô-ma 1",
    "videoId": "vid-71-rom-nt3",
    "youtubeId": "LvYR_Zt3PRk",
    "youtubeUrl": "https://youtu.be/LvYR_Zt3PRk",
    "vttPath": "/data/subtitles/LvYR_Zt3PRk.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 72,
    "id": "lesson-72-luk-nt2",
    "stage": 24,
    "stageLessonOrder": 3,
    "topic": "Cầu Thay & Tỉnh Thức",
    "book": "Lu-ca",
    "principleCode": "NT2",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-07-09",
    "unlockDateDisplay": "09/07/2027",
    "chapterId": "luk-1",
    "passageRef": "Lu-ca 1",
    "videoId": "vid-72-luk-nt2",
    "youtubeId": "Q50n2ATvQCA",
    "youtubeUrl": "https://youtu.be/Q50n2ATvQCA",
    "vttPath": "/data/subtitles/Q50n2ATvQCA.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 73,
    "id": "lesson-73-luk-nt10",
    "stage": 25,
    "stageLessonOrder": 1,
    "topic": "Trận Chiến Thuộc Linh",
    "book": "Lu-ca",
    "principleCode": "NT10",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-07-12",
    "unlockDateDisplay": "12/07/2027",
    "chapterId": "luk-4",
    "passageRef": "Lu-ca 4",
    "videoId": "vid-73-luk-nt10",
    "youtubeId": "98EamSF9nTA",
    "youtubeUrl": "https://youtu.be/98EamSF9nTA",
    "vttPath": "/data/subtitles/98EamSF9nTA.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 74,
    "id": "lesson-74-2co-nt18",
    "stage": 25,
    "stageLessonOrder": 2,
    "topic": "Trận Chiến Thuộc Linh",
    "book": "II Cô-rinh-tô",
    "principleCode": "NT18",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-07-15",
    "unlockDateDisplay": "15/07/2027",
    "chapterId": "2co-11",
    "passageRef": "II Cô-rinh-tô 11",
    "videoId": "vid-74-2co-nt18",
    "youtubeId": "XpWbpeRZAb4",
    "youtubeUrl": "https://youtu.be/XpWbpeRZAb4",
    "vttPath": "/data/subtitles/XpWbpeRZAb4.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 75,
    "id": "lesson-75-eph-nt15",
    "stage": 25,
    "stageLessonOrder": 3,
    "topic": "Trận Chiến Thuộc Linh",
    "book": "Ê-phê-sô",
    "principleCode": "NT15",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-07-16",
    "unlockDateDisplay": "16/07/2027",
    "chapterId": "eph-6",
    "passageRef": "Ê-phê-sô 6",
    "videoId": "vid-75-eph-nt15",
    "youtubeId": "tSFVCa04bnI",
    "youtubeUrl": "https://youtu.be/tSFVCa04bnI",
    "vttPath": "/data/subtitles/tSFVCa04bnI.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 76,
    "id": "lesson-76-2ti-nt9",
    "stage": 26,
    "stageLessonOrder": 1,
    "topic": "Tôi Tớ Của Chúa",
    "book": "II Ti-mô-thê",
    "principleCode": "NT9",
    "owner": "Giao",
    "ownerEmail": "huyentran.ttnh@gmail.com",
    "unlockDate": "2027-07-19",
    "unlockDateDisplay": "19/07/2027",
    "chapterId": "2ti-4",
    "passageRef": "II Ti-mô-thê 4",
    "videoId": "vid-76-2ti-nt9",
    "youtubeId": "NkrwaTAiw9Q",
    "youtubeUrl": "https://youtu.be/NkrwaTAiw9Q",
    "vttPath": "/data/subtitles/NkrwaTAiw9Q.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 77,
    "id": "lesson-77-jhn-nt40",
    "stage": 26,
    "stageLessonOrder": 2,
    "topic": "Tôi Tớ Của Chúa",
    "book": "Giăng",
    "principleCode": "NT40",
    "owner": "Quân",
    "ownerEmail": "cobedt123@gmail.com",
    "unlockDate": "2027-07-22",
    "unlockDateDisplay": "22/07/2027",
    "chapterId": "jhn-21",
    "passageRef": "Giăng 21",
    "videoId": "vid-77-jhn-nt40",
    "youtubeId": "ltNCzy6X6yM",
    "youtubeUrl": "https://youtu.be/ltNCzy6X6yM",
    "vttPath": "/data/subtitles/ltNCzy6X6yM.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  },
  {
    "index": 78,
    "id": "lesson-78-tit-nt6",
    "stage": 26,
    "stageLessonOrder": 3,
    "topic": "Tôi Tớ Của Chúa",
    "book": "Tít",
    "principleCode": "NT6",
    "owner": "Khoa",
    "ownerEmail": "trannguyenkhoa2005@gmail.com",
    "unlockDate": "2027-07-23",
    "unlockDateDisplay": "23/07/2027",
    "chapterId": "tit-2",
    "passageRef": "Tít 2",
    "videoId": "vid-78-tit-nt6",
    "youtubeId": "laedJbPZ7aY",
    "youtubeUrl": "https://youtu.be/laedJbPZ7aY",
    "vttPath": "/data/subtitles/laedJbPZ7aY.vi.vtt",
    "status": "draft",
    "studyQuestionSlots": [
      {
        "order": 1,
        "kind": "multi",
        "tag": "Quan sát · Cấu trúc"
      },
      {
        "order": 2,
        "kind": "cloze",
        "tag": "Quan sát · Neo câu gốc"
      },
      {
        "order": 3,
        "kind": "reflection",
        "tag": "Quan sát · Đặt câu hỏi"
      }
    ],
    "videoQuestionSlots": [
      {
        "order": 1,
        "kind": "choice",
        "tag": "Giải nghĩa · Soi bối cảnh"
      },
      {
        "order": 2,
        "kind": "reflection",
        "tag": "Áp dụng · Đời sống"
      }
    ]
  }
];

export const REWIND_CHECKPOINTS: RewindCheckpointTemplate[] = 
[
  {
    "stage": 1,
    "id": "rewind-stage-01",
    "title": "Nhìn lại · Chặng 1",
    "afterLessonIndex": 3,
    "lessonIds": [
      "lesson-dia-vi-moi",
      "lesson-giao-uoc-moi",
      "lesson-song-doi-moi"
    ],
    "topics": [
      "Địa Vị Mới",
      "Giao Ước Mới",
      "Sống Đổi Mới"
    ],
    "unlockDate": "2027-01-08",
    "unlockDateDisplay": "08/01/2027",
    "status": "ready"
  },
  {
    "stage": 2,
    "id": "rewind-stage-02",
    "title": "Nhìn lại · Chặng 2",
    "afterLessonIndex": 6,
    "lessonIds": [
      "lesson-04-luk-nt49",
      "lesson-05-act-nt23",
      "lesson-06-jhn-nt2"
    ],
    "topics": [
      "Đức Chúa Trời Toàn Trị",
      "Đức Chúa Trời Toàn Trị",
      "Đức Chúa Trời Toàn Trị"
    ],
    "unlockDate": "2027-01-15",
    "unlockDateDisplay": "15/01/2027",
    "status": "draft"
  },
  {
    "stage": 3,
    "id": "rewind-stage-03",
    "title": "Nhìn lại · Chặng 3",
    "afterLessonIndex": 9,
    "lessonIds": [
      "lesson-07-jhn-nt6",
      "lesson-08-jhn-nt22",
      "lesson-09-rom-nt16"
    ],
    "topics": [
      "Sự Tái Sinh",
      "Sự An Ninh",
      "Sự An Ninh"
    ],
    "unlockDate": "2027-01-22",
    "unlockDateDisplay": "22/01/2027",
    "status": "draft"
  },
  {
    "stage": 4,
    "id": "rewind-stage-04",
    "title": "Nhìn lại · Chặng 4",
    "afterLessonIndex": 12,
    "lessonIds": [
      "lesson-10-mat-nt20",
      "lesson-11-mat-nt42",
      "lesson-12-2co-nt7"
    ],
    "topics": [
      "Đức Tin Sống",
      "Đức Tin Sống",
      "Sự Bền Đổ"
    ],
    "unlockDate": "2027-01-29",
    "unlockDateDisplay": "29/01/2027",
    "status": "draft"
  },
  {
    "stage": 5,
    "id": "rewind-stage-05",
    "title": "Nhìn lại · Chặng 5",
    "afterLessonIndex": 15,
    "lessonIds": [
      "lesson-13-luk-nt30",
      "lesson-14-mrk-nt4",
      "lesson-15-eph-nt10"
    ],
    "topics": [
      "Sự Ăn Năn",
      "Sự Biến Đổi",
      "Bước Đi Cách Xứng Đáng"
    ],
    "unlockDate": "2027-02-19",
    "unlockDateDisplay": "19/02/2027",
    "status": "draft"
  },
  {
    "stage": 6,
    "id": "rewind-stage-06",
    "title": "Nhìn lại · Chặng 6",
    "afterLessonIndex": 18,
    "lessonIds": [
      "lesson-16-eph-nt11",
      "lesson-17-eph-nt12",
      "lesson-18-eph-nt13"
    ],
    "topics": [
      "Bước Đi Cách Xứng Đáng",
      "Bước Đi Cách Xứng Đáng",
      "Bước Đi Cách Xứng Đáng"
    ],
    "unlockDate": "2027-02-26",
    "unlockDateDisplay": "26/02/2027",
    "status": "draft"
  },
  {
    "stage": 7,
    "id": "rewind-stage-07",
    "title": "Nhìn lại · Chặng 7",
    "afterLessonIndex": 21,
    "lessonIds": [
      "lesson-19-rom-nt9",
      "lesson-20-rom-nt18",
      "lesson-21-rom-nt19"
    ],
    "topics": [
      "Ân Điển",
      "Ân Điển",
      "Ân Điển"
    ],
    "unlockDate": "2027-03-05",
    "unlockDateDisplay": "05/03/2027",
    "status": "draft"
  },
  {
    "stage": 8,
    "id": "rewind-stage-08",
    "title": "Nhìn lại · Chặng 8",
    "afterLessonIndex": 24,
    "lessonIds": [
      "lesson-22-1co-nt1",
      "lesson-23-1co-nt4",
      "lesson-24-eph-nt8"
    ],
    "topics": [
      "Ân Điển",
      "Sự Đáp Ứng",
      "Sự Đáp Ứng"
    ],
    "unlockDate": "2027-03-12",
    "unlockDateDisplay": "12/03/2027",
    "status": "draft"
  },
  {
    "stage": 9,
    "id": "rewind-stage-09",
    "title": "Nhìn lại · Chặng 9",
    "afterLessonIndex": 27,
    "lessonIds": [
      "lesson-25-act-nt13",
      "lesson-26-mat-nt12",
      "lesson-27-luk-nt17"
    ],
    "topics": [
      "Sự Bắt Bớ",
      "Yêu Như Chúa Yêu",
      "Sự Thương Xót"
    ],
    "unlockDate": "2027-03-19",
    "unlockDateDisplay": "19/03/2027",
    "status": "draft"
  },
  {
    "stage": 10,
    "id": "rewind-stage-10",
    "title": "Nhìn lại · Chặng 10",
    "afterLessonIndex": 30,
    "lessonIds": [
      "lesson-28-jas-nt10",
      "lesson-29-mat-nt14",
      "lesson-30-mrk-nt15"
    ],
    "topics": [
      "Sự Khiêm Nhường",
      "Động Cơ Thuần Khiết",
      "Động Cơ Thuần Khiết"
    ],
    "unlockDate": "2027-03-26",
    "unlockDateDisplay": "26/03/2027",
    "status": "draft"
  },
  {
    "stage": 11,
    "id": "rewind-stage-11",
    "title": "Nhìn lại · Chặng 11",
    "afterLessonIndex": 33,
    "lessonIds": [
      "lesson-31-luk-nt21",
      "lesson-32-luk-nt29",
      "lesson-33-act-nt1"
    ],
    "topics": [
      "Sự Quân Bình",
      "Sự Quân Bình",
      "Sự Quân Bình"
    ],
    "unlockDate": "2027-04-02",
    "unlockDateDisplay": "02/04/2027",
    "status": "draft"
  },
  {
    "stage": 12,
    "id": "rewind-stage-12",
    "title": "Nhìn lại · Chặng 12",
    "afterLessonIndex": 36,
    "lessonIds": [
      "lesson-34-1pe-nt8",
      "lesson-35-1co-nt15",
      "lesson-36-act-nt34"
    ],
    "topics": [
      "Hôn Nhân",
      "Hôn Nhân",
      "Hôn Nhân"
    ],
    "unlockDate": "2027-04-09",
    "unlockDateDisplay": "09/04/2027",
    "status": "draft"
  },
  {
    "stage": 13,
    "id": "rewind-stage-13",
    "title": "Nhìn lại · Chặng 13",
    "afterLessonIndex": 39,
    "lessonIds": [
      "lesson-37-1th-nt8",
      "lesson-38-mat-nt16",
      "lesson-39-php-nt7"
    ],
    "topics": [
      "Công Việc",
      "Sự Ưu Tiên",
      "Sự Sáng"
    ],
    "unlockDate": "2027-04-16",
    "unlockDateDisplay": "16/04/2027",
    "status": "draft"
  },
  {
    "stage": 14,
    "id": "rewind-stage-14",
    "title": "Nhìn lại · Chặng 14",
    "afterLessonIndex": 42,
    "lessonIds": [
      "lesson-40-mrk-nt17",
      "lesson-41-1pe-nt3",
      "lesson-42-col-nt4"
    ],
    "topics": [
      "Sự Vâng Phục",
      "Sự Vâng Phục",
      "Sự Vâng Phục"
    ],
    "unlockDate": "2027-04-23",
    "unlockDateDisplay": "23/04/2027",
    "status": "draft"
  },
  {
    "stage": 15,
    "id": "rewind-stage-15",
    "title": "Nhìn lại · Chặng 15",
    "afterLessonIndex": 45,
    "lessonIds": [
      "lesson-43-luk-nt22",
      "lesson-44-luk-nt39",
      "lesson-45-luk-nt40"
    ],
    "topics": [
      "Lời Cầu Nguyện",
      "Lời Cầu Nguyện",
      "Lời Cầu Nguyện"
    ],
    "unlockDate": "2027-05-07",
    "unlockDateDisplay": "07/05/2027",
    "status": "draft"
  },
  {
    "stage": 16,
    "id": "rewind-stage-16",
    "title": "Nhìn lại · Chặng 16",
    "afterLessonIndex": 48,
    "lessonIds": [
      "lesson-46-1jn-nt16",
      "lesson-47-jhn-nt15",
      "lesson-48-col-nt8"
    ],
    "topics": [
      "Lời Cầu Nguyện",
      "Gia Đình",
      "Gia Đình"
    ],
    "unlockDate": "2027-05-14",
    "unlockDateDisplay": "14/05/2027",
    "status": "draft"
  },
  {
    "stage": 17,
    "id": "rewind-stage-17",
    "title": "Nhìn lại · Chặng 17",
    "afterLessonIndex": 51,
    "lessonIds": [
      "lesson-49-mat-nt5",
      "lesson-50-mat-nt10",
      "lesson-51-1co-nt26"
    ],
    "topics": [
      "Sự Cám Dỗ",
      "Sự Cám Dỗ",
      "Yêu Thương & Phục Vụ"
    ],
    "unlockDate": "2027-05-21",
    "unlockDateDisplay": "21/05/2027",
    "status": "draft"
  },
  {
    "stage": 18,
    "id": "rewind-stage-18",
    "title": "Nhìn lại · Chặng 18",
    "afterLessonIndex": 54,
    "lessonIds": [
      "lesson-52-1co-nt27",
      "lesson-53-2co-nt19",
      "lesson-54-1pe-nt11"
    ],
    "topics": [
      "Yêu Thương & Phục Vụ",
      "Yêu Thương & Phục Vụ",
      "Yêu Thương & Phục Vụ"
    ],
    "unlockDate": "2027-05-28",
    "unlockDateDisplay": "28/05/2027",
    "status": "draft"
  },
  {
    "stage": 19,
    "id": "rewind-stage-19",
    "title": "Nhìn lại · Chặng 19",
    "afterLessonIndex": 57,
    "lessonIds": [
      "lesson-55-mat-nt13",
      "lesson-56-rom-nt24",
      "lesson-57-1th-nt11"
    ],
    "topics": [
      "Yêu Thương & Tha Thứ",
      "Yêu Thương & Tha Thứ",
      "Yêu Thương & Tha Thứ"
    ],
    "unlockDate": "2027-06-04",
    "unlockDateDisplay": "04/06/2027",
    "status": "draft"
  },
  {
    "stage": 20,
    "id": "rewind-stage-20",
    "title": "Nhìn lại · Chặng 20",
    "afterLessonIndex": 60,
    "lessonIds": [
      "lesson-58-1co-nt32",
      "lesson-59-2co-nt13",
      "lesson-60-2co-nt16"
    ],
    "topics": [
      "Sự Ban Cho",
      "Sự Ban Cho",
      "Sự Ban Cho"
    ],
    "unlockDate": "2027-06-11",
    "unlockDateDisplay": "11/06/2027",
    "status": "draft"
  },
  {
    "stage": 21,
    "id": "rewind-stage-21",
    "title": "Nhìn lại · Chặng 21",
    "afterLessonIndex": 63,
    "lessonIds": [
      "lesson-61-2ti-nt8",
      "lesson-62-col-nt6",
      "lesson-63-1co-nt6"
    ],
    "topics": [
      "Lẽ Thật Từ Kinh Thánh",
      "Lẽ Thật Từ Kinh Thánh",
      "Lẽ Thật Từ Kinh Thánh"
    ],
    "unlockDate": "2027-06-18",
    "unlockDateDisplay": "18/06/2027",
    "status": "draft"
  },
  {
    "stage": 22,
    "id": "rewind-stage-22",
    "title": "Nhìn lại · Chặng 22",
    "afterLessonIndex": 66,
    "lessonIds": [
      "lesson-64-1pe-nt4",
      "lesson-65-jas-nt5",
      "lesson-66-1ti-nt15"
    ],
    "topics": [
      "Lẽ Thật Từ Kinh Thánh",
      "Lẽ Thật Từ Kinh Thánh",
      "Kỷ Luật Thuộc Linh"
    ],
    "unlockDate": "2027-06-25",
    "unlockDateDisplay": "25/06/2027",
    "status": "draft"
  },
  {
    "stage": 23,
    "id": "rewind-stage-23",
    "title": "Nhìn lại · Chặng 23",
    "afterLessonIndex": 69,
    "lessonIds": [
      "lesson-67-heb-nt20",
      "lesson-68-luk-nt35",
      "lesson-69-rom-nt17"
    ],
    "topics": [
      "Lòng Thương Xót",
      "Lòng Thương Xót",
      "Lòng Thương Xót"
    ],
    "unlockDate": "2027-07-02",
    "unlockDateDisplay": "02/07/2027",
    "status": "draft"
  },
  {
    "stage": 24,
    "id": "rewind-stage-24",
    "title": "Nhìn lại · Chặng 24",
    "afterLessonIndex": 72,
    "lessonIds": [
      "lesson-70-rom-nt15",
      "lesson-71-rom-nt3",
      "lesson-72-luk-nt2"
    ],
    "topics": [
      "Cầu Thay & Tỉnh Thức",
      "Cầu Thay & Tỉnh Thức",
      "Cầu Thay & Tỉnh Thức"
    ],
    "unlockDate": "2027-07-09",
    "unlockDateDisplay": "09/07/2027",
    "status": "draft"
  },
  {
    "stage": 25,
    "id": "rewind-stage-25",
    "title": "Nhìn lại · Chặng 25",
    "afterLessonIndex": 75,
    "lessonIds": [
      "lesson-73-luk-nt10",
      "lesson-74-2co-nt18",
      "lesson-75-eph-nt15"
    ],
    "topics": [
      "Trận Chiến Thuộc Linh",
      "Trận Chiến Thuộc Linh",
      "Trận Chiến Thuộc Linh"
    ],
    "unlockDate": "2027-07-16",
    "unlockDateDisplay": "16/07/2027",
    "status": "draft"
  },
  {
    "stage": 26,
    "id": "rewind-stage-26",
    "title": "Nhìn lại · Chặng 26",
    "afterLessonIndex": 78,
    "lessonIds": [
      "lesson-76-2ti-nt9",
      "lesson-77-jhn-nt40",
      "lesson-78-tit-nt6"
    ],
    "topics": [
      "Tôi Tớ Của Chúa",
      "Tôi Tớ Của Chúa",
      "Tôi Tớ Của Chúa"
    ],
    "unlockDate": "2027-07-23",
    "unlockDateDisplay": "23/07/2027",
    "status": "draft"
  }
];

/** Kiểm tra ngày hiện tại đã đến ngày mở khóa bài học chưa (so sánh YYYY-MM-DD). */
export function isLessonDateUnlocked(unlockDate: string, now: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(unlockDate)) return false;
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` >= unlockDate;
}

/** Thống kê số bài theo người phụ trách và trạng thái sẵn sàng. */
export function getCurriculumSummary() {
  const byOwner: Record<CurriculumOwner, number> = { Quân: 0, Khoa: 0, Giao: 0 };
  let ready = 0;
  for (const lesson of CURRICULUM_LESSONS) {
    byOwner[lesson.owner] += 1;
    if (lesson.status === 'ready') ready += 1;
  }
  return {
    total: CURRICULUM_LESSONS.length,
    stages: REWIND_CHECKPOINTS.length,
    ready,
    draft: CURRICULUM_LESSONS.length - ready,
    byOwner,
  };
}
