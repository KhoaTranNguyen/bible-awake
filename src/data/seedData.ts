import type { BibleChapter, RoadmapLesson, StudyQuestion, VideoLesson } from '../types';

export const BIBLE_CHAPTERS: BibleChapter[] = [
  {
    id: 'john-1',
    book: 'Giăng',
    chapter: 1,
    title: 'Ngôi Lời trở nên xác thịt',
    verses: [
      {
        verse: 1,
        vi: 'Ban đầu có Ngôi Lời, Ngôi Lời ở cùng Đức Chúa Trời, và Ngôi Lời là Đức Chúa Trời.',
        en: 'In the beginning was the Word, and the Word was with God, and the Word was God.',
      },
      {
        verse: 4,
        vi: 'Trong Ngài có sự sống, sự sống là sự sáng của loài người.',
        en: 'In him was life, and that life was the light of all mankind.',
      },
      {
        verse: 5,
        vi: 'Sự sáng soi trong tối tăm, tối tăm chẳng hề nhận lấy sự sáng.',
        en: 'The light shines in the darkness, and the darkness has not overcome it.',
      },
      {
        verse: 12,
        vi: 'Nhưng hễ ai đã nhận Ngài, thì Ngài ban cho quyền phép trở nên con cái Đức Chúa Trời, là ban cho những kẻ tin danh Ngài.',
        en: 'Yet to all who did receive him, to those who believed in his name, he gave the right to become children of God.',
      },
      {
        verse: 14,
        vi: 'Ngôi Lời đã trở nên xác thịt, ở giữa chúng ta, đầy ơn và lẽ thật; chúng ta đã ngắm xem sự vinh hiển của Ngài, thật như vinh hiển của Con một đến từ nơi Cha.',
        en: 'The Word became flesh and made his dwelling among us. We have seen his glory, the glory of the one and only Son, who came from the Father, full of grace and truth.',
      },
    ],
  },
  {
    id: 'john-3',
    book: 'Giăng',
    chapter: 3,
    title: 'Đối thoại với Ni-cô-đem',
    verses: [
      {
        verse: 1,
        vi: 'Trong vòng người Pha-ri-si, có người tên là Ni-cô-đem, là một người trong những kẻ cai trị dân Giu-đa.',
        en: 'Now there was a Pharisee, a man named Nicodemus who was a member of the Jewish ruling council.',
      },
      {
        verse: 2,
        vi: 'Ban đêm, người này đến cùng Đức Chúa Giê-xu mà nói rằng: Thưa Thầy, chúng tôi biết Thầy là giáo sư từ Đức Chúa Trời đến; vì những phép lạ Thầy đã làm đó, nếu Đức Chúa Trời chẳng ở cùng, thì không ai làm được.',
        en: 'He came to Jesus at night and said, "Rabbi, we know that you are a teacher who has come from God. For no one could perform the signs you are doing if God were not with him."',
      },
      {
        verse: 3,
        vi: 'Đức Chúa Giê-xu đáp rằng: Quả thật, quả thật, ta nói cùng ngươi, nếu một người chẳng sanh lại, thì không thể thấy được nước Đức Chúa Trời.',
        en: 'Jesus replied, "Very truly I tell you, no one can see the kingdom of God unless they are born again."',
      },
      {
        verse: 14,
        vi: 'Như Môi-se đã treo con rắn lên trong đồng vắng thể nào, thì Con người cũng phải bị treo lên thể ấy,',
        en: 'Just as Moses lifted up the snake in the wilderness, so the Son of Man must be lifted up,',
      },
      {
        verse: 15,
        vi: 'hầu cho hễ ai tin Ngài đều được sự sống đời đời.',
        en: 'that everyone who believes may have eternal life in him.',
      },
      {
        verse: 16,
        vi: 'Vì Đức Chúa Trời yêu thương thế gian, đến nỗi đã ban Con một của Ngài, hầu cho hễ ai tin Con ấy không bị hư mất mà được sự sống đời đời.',
        en: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.',
      },
      {
        verse: 17,
        vi: 'Vả, Đức Chúa Trời đã sai Con Ngài xuống thế gian, chẳng phải để đoán xét thế gian đâu, nhưng hầu cho thế gian nhờ Con ấy mà được cứu.',
        en: 'For God did not send his Son into the world to condemn the world, but to save the world through him.',
      },
      {
        verse: 18,
        vi: 'Ai tin Ngài thì chẳng bị đoán xét đâu; ai không tin thì đã bị đoán xét rồi, vì không tin đến danh Con một Đức Chúa Trời.',
        en: 'Whoever believes in him is not condemned, but whoever does not believe stands condemned already because they have not believed in the name of God’s one and only Son.',
      },
      {
        verse: 19,
        vi: 'Vả, sự đoán xét đó là như vầy: sự sáng đã đến thế gian, mà người ta ưa sự tối tăm hơn sự sáng, vì việc làm của họ là xấu xa.',
        en: 'This is the verdict: Light has come into the world, but people loved darkness instead of light because their deeds were evil.',
      },
    ],
  },
  {
    id: 'john-4',
    book: 'Giăng',
    chapter: 4,
    title: 'Nước hằng sống',
    verses: [
      {
        verse: 10,
        vi: 'Đức Chúa Giê-xu đáp rằng: Ví bằng ngươi biết sự ban cho của Đức Chúa Trời, và biết người nói với ngươi: Hãy cho ta uống, là ai, thì chắc ngươi sẽ xin người, và người sẽ ban nước sống cho ngươi.',
        en: 'Jesus answered her, "If you knew the gift of God and who it is that asks you for a drink, you would have asked him and he would have given you living water."',
      },
      {
        verse: 13,
        vi: 'Đức Chúa Giê-xu đáp rằng: Phàm ai uống nước này vẫn còn khát mãi;',
        en: 'Jesus answered, "Everyone who drinks this water will be thirsty again,',
      },
      {
        verse: 14,
        vi: 'nhưng uống nước ta sẽ cho, thì chẳng hề khát nữa. Nước ta cho sẽ thành một mạch nước trong người đó, văng ra cho đến sự sống đời đời.',
        en: 'but whoever drinks the water I give them will never thirst. Indeed, the water I give them will become in them a spring of water welling up to eternal life."',
      },
      {
        verse: 24,
        vi: 'Đức Chúa Trời là Thần, nên ai thờ lạy Ngài thì phải lấy tâm thần và lẽ thật mà thờ lạy.',
        en: 'God is spirit, and his worshipers must worship in the Spirit and in truth.',
      },
    ],
  },
];

export const STUDY_QUESTIONS: StudyQuestion[] = [
  {
    id: 'q-john1-1',
    chapterId: 'john-1',
    refLabel: '1:1–5',
    linkedVerses: [1, 4, 5],
    prompt: 'Hình ảnh “sự sáng soi trong tối tăm” gợi lên điều gì về cách Ngôi Lời bước vào thế giới?',
  },
  {
    id: 'q-john1-2',
    chapterId: 'john-1',
    refLabel: '1:12–14',
    linkedVerses: [12, 14],
    prompt: 'Việc Ngôi Lời “đầy ơn và lẽ thật” ở giữa chúng ta mang lại ý nghĩa gì cho đời sống bạn hôm nay?',
  },
  {
    id: 'q-john3-1',
    chapterId: 'john-3',
    refLabel: '3:1–3',
    linkedVerses: [1, 2, 3],
    prompt: 'Vì sao Ni-cô-đem tìm đến Chúa Giê-xu vào ban đêm?',
  },
  {
    id: 'q-john3-2',
    chapterId: 'john-3',
    refLabel: '3:16',
    linkedVerses: [16],
    prompt: 'Cụm từ “ban Con một” cho thấy điều gì về tình yêu của Đức Chúa Trời?',
  },
  {
    id: 'q-john3-3',
    chapterId: 'john-3',
    refLabel: '3:19',
    linkedVerses: [17, 18, 19],
    prompt: 'Điều gì khiến ta đôi khi chọn bóng tối hơn ánh sáng?',
  },
  {
    id: 'q-john4-1',
    chapterId: 'john-4',
    refLabel: '4:10–14',
    linkedVerses: [10, 13, 14],
    prompt: '“Nước hằng sống” khác với những điều tạm thời ta thường tìm kiếm ở điểm nào?',
  },
  {
    id: 'q-john4-2',
    chapterId: 'john-4',
    refLabel: '4:24',
    linkedVerses: [24],
    prompt: 'Thờ phượng “bằng tâm thần và lẽ thật” trông như thế nào trong một ngày bình thường?',
  },
];

export const ROADMAP_LESSONS: RoadmapLesson[] = [
  {
    id: 'john-1-study',
    index: 1,
    title: 'Giăng 1',
    subtitle: 'Ngôi Lời',
    type: 'study',
    chapterId: 'john-1',
    route: '/study?chapter=john-1',
    quip: 'Khởi đầu cực mượt!',
  },
  {
    id: 'john-1-video',
    index: 2,
    title: 'Video 1',
    subtitle: 'Tổng quan Giăng',
    type: 'video',
    videoId: 'john-overview',
    route: '/video?id=john-overview',
    quip: 'Video hay lắm đó!',
  },
  {
    id: 'john-3-study',
    index: 3,
    title: 'Giăng 3',
    subtitle: 'Tái sinh',
    type: 'study',
    chapterId: 'john-3',
    route: '/study?chapter=john-3',
    quip: 'Đọc Giăng 3 nhé! 😆',
  },
  {
    id: 'john-3-video',
    index: 4,
    title: 'Video 2',
    subtitle: 'Ánh sáng & Tái sinh',
    type: 'video',
    videoId: 'john-3-light',
    route: '/video?id=john-3-light',
    quip: 'Xem video cho dễ nhớ!',
  },
  {
    id: 'john-4-study',
    index: 5,
    title: 'Giăng 4',
    subtitle: 'Nước hằng sống',
    type: 'study',
    chapterId: 'john-4',
    route: '/study?chapter=john-4',
    quip: 'Uống nước hằng sống nào!',
  },
  {
    id: 'john-5-study',
    index: 6,
    title: 'Giăng 5',
    subtitle: 'Quyền năng Con',
    type: 'study',
    chapterId: 'john-4',
    route: '/study?chapter=john-4',
    quip: 'Sắp tới đích rồi nè!',
  },
];

export const VIDEO_LESSONS: VideoLesson[] = [
  {
    id: 'john-3-light',
    youtubeId: 'RUfh_wOsauk',
    title: 'Phúc Âm Giăng — Ánh Sáng & Tái Sinh (Phần 2)',
    reference: 'Giăng 3:1–21',
    durationSec: 492,
    cues: [
      {
        id: 'c1',
        start: 0,
        end: 7,
        vi: 'Mọi câu hỏi của ông đều bắt nguồn từ một nỗi khát khao sâu thẳm.',
        en: 'All of his questions came from a deep longing within.',
      },
      {
        id: 'c2',
        start: 7,
        end: 14,
        vi: 'Khi ấy, bóng tối bao phủ cuộc đối thoại trong đêm tĩnh lặng.',
        en: 'In that moment, darkness framed their conversation in the quiet night.',
      },
      {
        id: 'c3',
        start: 14,
        end: 22,
        vi: 'Nhưng tình yêu của Đức Chúa Trời — lại mở ra một khởi đầu mới.',
        en: 'Yet the love of God opens a brand new beginning.',
      },
      {
        id: 'c4',
        start: 22,
        end: 30,
        vi: 'Tái sinh không phải là cố gắng làm tốt hơn, mà là đón nhận sự sống.',
        en: 'Being born again is not trying harder, it is receiving new life.',
      },
      {
        id: 'c5',
        start: 30,
        end: 38,
        vi: 'Và khi ánh sáng chiếu soi, không bóng tối nào còn giữ được ta.',
        en: 'And when the light shines in, no darkness can hold us back.',
      },
      {
        id: 'c6',
        start: 38,
        end: 48,
        vi: 'Đức Chúa Trời chẳng sai Con Ngài để đoán xét, nhưng để cứu chuộc.',
        en: 'God did not send his Son to condemn the world, but to save it.',
      },
      {
        id: 'c7',
        start: 48,
        end: 58,
        vi: 'Hãy bước ra ánh sáng mỗi ngày bằng lòng tin đơn sơ và bình an.',
        en: 'Step into the light each day with simple faith and peace.',
      },
    ],
  },
  {
    id: 'john-overview',
    youtubeId: 'G-2e9mMf7E8',
    title: 'Tổng quan Phúc Âm Giăng (Phần 1)',
    reference: 'Giăng 1–12',
    durationSec: 492,
    cues: [
      {
        id: 'o1',
        start: 0,
        end: 8,
        vi: 'Phúc Âm Giăng mở ra bằng tiếng vang của buổi sáng tạo ban đầu.',
        en: 'The Gospel of John opens with echoes of the very first creation.',
      },
      {
        id: 'o2',
        start: 8,
        end: 16,
        vi: 'Ngôi Lời hằng hữu đã bước vào lịch sử nhân loại đầy ơn và lẽ thật.',
        en: 'The eternal Word stepped into human history full of grace and truth.',
      },
      {
        id: 'o3',
        start: 16,
        end: 25,
        vi: 'Từng dấu lạ trong sách đều chỉ về một câu hỏi: Bạn có tin Ngài không?',
        en: 'Every sign in the book points to one question: Will you believe in him?',
      },
    ],
  },
];
