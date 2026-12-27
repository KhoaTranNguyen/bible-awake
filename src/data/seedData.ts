import type {
  BibleChapter,
  RoadmapLesson,
  StudyQuestion,
  VideoLesson,
  VideoQuestion,
} from '../types';

export const BIBLE_CHAPTERS: BibleChapter[] = [
  {
    "id": "rom-10",
    "book": "Rô-ma",
    "chapter": 10,
    "title": "Địa Vị Mới",
    "verses": [
      {
        "verse": 1,
        "vi": "Hỡi anh em, sự ước ao trong lòng tôi và lời tôi vì dân Y-sơ-ra-ên cầu nguyện cùng Đức Chúa Trời, ấy là cho họ được cứu.",
        "en": "Brothers, my heart’s desire and prayer to God for the Israelites is for their salvation."
      },
      {
        "verse": 2,
        "vi": "Vì tôi làm chứng cho họ rằng họ có lòng sốt sắng về Đức Chúa Trời, nhưng lòng sốt sắng đó là không phải theo trí khôn.",
        "en": "For I testify about them that they are zealous for God, but not on the basis of knowledge."
      },
      {
        "verse": 3,
        "vi": "Bởi họ không nhận biết sự công bình của Đức Chúa Trời và tìm cách lập sự công bình riêng của mình, nên không chịu phục sự công bình của Đức Chúa Trời;",
        "en": "Because they were ignorant of God’s righteousness and sought to establish their own, they did not submit to God’s righteousness."
      },
      {
        "verse": 4,
        "vi": "vì Đấng Christ là sự cuối cùng của luật pháp, đặng xưng mọi kẻ tin là công bình.",
        "en": "For Christ is the end of the law, to bring righteousness to everyone who believes."
      },
      {
        "verse": 5,
        "vi": "Vả, Môi-se luận sự công bình đến bởi luật pháp cách nầy: Hễ ai làm theo điều đó thì nhờ đó mà sống.",
        "en": "For concerning the righteousness that is by the law, Moses writes: “The man who does these things will live by them.”"
      },
      {
        "verse": 6,
        "vi": "Nhưng sự công bình đến bởi đức tin, thì nói như vầy: Chớ nói trong lòng ngươi rằng: Ai sẽ lên trời? ấy là để đem Đấng Christ xuống;",
        "en": "But the righteousness that is by faith says: “Do not say in your heart, ‘Who will ascend into heaven?’ (that is, to bring Christ down)"
      },
      {
        "verse": 7,
        "vi": "hay là: Ai sẽ xuống vực sâu? ấy là để đem Đấng Christ từ trong kẻ chết lại lên.",
        "en": "or, ‘Who will descend into the Abyss?’ (that is, to bring Christ up from the dead).”"
      },
      {
        "verse": 8,
        "vi": "Nhưng nói làm sao? Đạo ở gần ngươi, ở trong miệng và trong lòng ngươi. Ấy là đạo đức tin mà chúng ta giảng dạy.",
        "en": "But what does it say? “The word is near you; it is in your mouth and in your heart,” that is, the word of faith we are proclaiming:"
      },
      {
        "verse": 9,
        "vi": "Vậy nếu miệng ngươi xưng Đức Chúa Jêsus ra và lòng ngươi tin rằng Đức Chúa Trời đã khiến Ngài từ kẻ chết sống lại, thì ngươi sẽ được cứu;",
        "en": "that if you confess with your mouth, “Jesus is Lord,” and believe in your heart that God raised Him from the dead, you will be saved."
      },
      {
        "verse": 10,
        "vi": "vì tin bởi trong lòng mà được sự công bình, còn bởi miệng làm chứng mà được sự cứu rỗi.",
        "en": "For with your heart you believe and are justified, and with your mouth you confess and are saved."
      },
      {
        "verse": 11,
        "vi": "Vả, Kinh-Thánh nói rằng: Kẻ nào tin Ngài sẽ chẳng bị hổ thẹn.",
        "en": "It is just as the Scripture says: “Anyone who believes in Him will never be put to shame.”"
      },
      {
        "verse": 12,
        "vi": "Trong người Giu-đa và người Gờ-réc không có sự phân biệt gì hết, vì họ có chung một Chúa, giàu ơn đối với mọi kẻ kêu xin Ngài.",
        "en": "For there is no difference between Jew and Greek: The same Lord is Lord of all, and gives richly to all who call on Him,"
      },
      {
        "verse": 13,
        "vi": "Vì ai kêu cầu danh Chúa thì sẽ được cứu.",
        "en": "for, “Everyone who calls on the name of the Lord will be saved.”"
      },
      {
        "verse": 14,
        "vi": "Nhưng họ chưa tin Ngài thì kêu cầu sao được? Chưa nghe nói về Ngài thì làm thể nào mà tin? Nếu chẳng ai rao giảng, thì nghe làm sao?",
        "en": "How then can they call on the One in whom they have not believed? And how can they believe in the One of whom they have not heard? And how can they hear without someone to preach?"
      },
      {
        "verse": 15,
        "vi": "Lại nếu chẳng ai được sai đi, thì rao giảng thể nào? như có chép rằng: Những bàn chân kẻ rao truyền tin lành là tốt đẹp biết bao!",
        "en": "And how can they preach unless they are sent? As it is written: “How beautiful are the feet of those who bring good news!”"
      },
      {
        "verse": 16,
        "vi": "Nhưng chẳng phải mọi người đều nghe theo tin lành đâu; vì Ê-sai có nói rằng: Lạy Chúa, ai tin lời chúng tôi rao giảng?",
        "en": "But not all of them welcomed the good news. For Isaiah says, “Lord, who has believed our message?”"
      },
      {
        "verse": 17,
        "vi": "Như vậy, đức tin đến bởi sự người ta nghe, mà người ta nghe, là khi lời của Đấng Christ được rao giảng.",
        "en": "Consequently, faith comes by hearing, and hearing by the word of Christ."
      },
      {
        "verse": 18,
        "vi": "Nhưng tôi hỏi: Có phải là họ chưa nghe chăng? Trái lại, Tiếng của các sứ giả đã vang khắp đất, Và lời của sứ giả đã đạt đến cùng thế gian.",
        "en": "But I ask, did they not hear? Indeed they did: “Their voice has gone out into all the earth, their words to the ends of the world.”"
      },
      {
        "verse": 19,
        "vi": "Tôi lại hỏi: Thế mà dân Y-sơ-ra-ên chẳng biết chi hết sao? Môi-se đã nói rằng: Ta sẽ giục lòng ganh tị các ngươi bởi kẻ chẳng phải là dân; Ta sẽ chọc giận các ngươi bởi một dân ngu dốt.",
        "en": "I ask instead, did Israel not understand? First, Moses says: “I will make you jealous by those who are not a nation; I will make you angry by a nation without understanding.”"
      },
      {
        "verse": 20,
        "vi": "Lại Ê-sai nói cách bạo dạn rằng: Những kẻ chẳng tìm kiếm ta thì đã gặp thấy ta, Ta đã tỏ mình ra cho kẻ chẳng hỏi han ta.",
        "en": "And Isaiah boldly says: “I was found by those who did not seek Me; I revealed Myself to those who did not ask for Me.”"
      },
      {
        "verse": 21,
        "vi": "Song về dân Y-sơ-ra-ên, thì rằng: Ta đã giơ tay ra cả ngày hướng về dân bội nghịch và hay nói trái.",
        "en": "But as for Israel he says: “All day long I have held out My hands to a disobedient and obstinate people.”"
      }
    ]
  },
  {
    "id": "heb-13",
    "book": "Hê-bơ-rơ",
    "chapter": 13,
    "title": "Giao Ước Mới",
    "verses": [
      {
        "verse": 1,
        "vi": "Hãy hằng có tình yêu thương anh em.",
        "en": "Continue in brotherly love."
      },
      {
        "verse": 2,
        "vi": "Chớ quên sự tiếp khách; có khi kẻ làm điều đó, đã tiếp đãi thiên sứ mà không biết.",
        "en": "Do not neglect to show hospitality to strangers, for by so doing some people have entertained angels without knowing it."
      },
      {
        "verse": 3,
        "vi": "Hãy nhớ những kẻ mắc vòng xiềng xích, như mình cùng phải xiềng xích với họ, lại cũng hãy nhớ những kẻ bị ngược đãi, vì mình cũng có thân thể giống như họ.",
        "en": "Remember those in prison as if you were bound with them, and those who are mistreated as if you were suffering with them."
      },
      {
        "verse": 4,
        "vi": "Mọi người phải kính trọng sự hôn nhân, chốn quê phòng chớ có ô uế, vì Đức Chúa Trời sẽ đoán phạt kẻ dâm dục cùng kẻ phạm tội ngoại tình.",
        "en": "Marriage should be honored by all and the marriage bed kept undefiled, for God will judge the sexually immoral and adulterers."
      },
      {
        "verse": 5,
        "vi": "Chớ tham tiền; hãy lấy điều mình có làm đủ rồi, vì chính Đức Chúa Trời có phán rằng: Ta sẽ chẳng lìa ngươi đâu, chẳng bỏ ngươi đâu.",
        "en": "Keep your lives free from the love of money and be content with what you have, for God has said: “Never will I leave you, never will I forsake you.”"
      },
      {
        "verse": 6,
        "vi": "Như vậy, chúng ta được lấy lòng tin chắc mà nói rằng: Chúa giúp đỡ tôi, tôi không sợ chi hết. Người đời làm chi tôi được?",
        "en": "So we say with confidence: “The Lord is my helper; I will not be afraid. What can man do to me?”"
      },
      {
        "verse": 7,
        "vi": "Hãy nhớ những người dắt dẫn mình, đã truyền đạo Đức Chúa Trời cho mình; hãy nghĩ xem sự cuối cùng đời họ là thể nào, và học đòi đức tin họ.",
        "en": "Remember your leaders who spoke the word of God to you. Consider the outcome of their way of life and imitate their faith."
      },
      {
        "verse": 8,
        "vi": "Đức Chúa Jêsus Christ hôm qua, ngày nay, và cho đến đời đời không hề thay đổi.",
        "en": "Jesus Christ is the same yesterday and today and forever."
      },
      {
        "verse": 9,
        "vi": "Anh em chớ để cho mọi thứ đạo lạ dỗ dành mình; vì lòng nhờ ân điển được vững bền, ấy là tốt, chớ không phải nhờ đồ ăn, là sự chẳng ích chi cho kẻ làm như vậy.",
        "en": "Do not be carried away by all kinds of strange teachings, for it is good for the heart to be strengthened by grace and not by foods of no value to those devoted to them."
      },
      {
        "verse": 10,
        "vi": "Chúng ta có một cái bàn thờ, phàm kẻ hầu việc trong đền tạm không có phép lấy gì tại đó mà ăn.",
        "en": "We have an altar from which those who serve at the tabernacle have no right to eat."
      },
      {
        "verse": 11,
        "vi": "Vả, huyết của con sinh bị thầy tế lễ thượng phẩm đem vào nơi thánh để làm lễ chuộc tội, còn thân thể nó thì đốt đi bên ngoài trại quân.",
        "en": "Although the high priest brings the blood of animals into the Holy Place as a sacrifice for sin, the bodies are burned outside the camp."
      },
      {
        "verse": 12,
        "vi": "Ấy vì đó mà chính mình Đức Chúa Jêsus đã chịu khổ tại ngoài cửa thành để lấy huyết mình làm cho dân nên thánh.",
        "en": "And so Jesus also suffered outside the city gate, to sanctify the people by His own blood."
      },
      {
        "verse": 13,
        "vi": "Vậy nên chúng ta hãy ra ngoài trại quân, đặng đi tới cùng Ngài, đồng chịu điều sỉ nhục.",
        "en": "Therefore let us go to Him outside the camp, bearing the disgrace He bore."
      },
      {
        "verse": 14,
        "vi": "Vì dưới đời nầy, chúng ta không có thành còn luôn mãi, nhưng chúng ta tìm thành hầu đến.",
        "en": "For here we do not have a permanent city, but we are looking for the city that is to come."
      },
      {
        "verse": 15,
        "vi": "Vậy, hãy cậy Đức Chúa Jêsus mà hằng dâng tế lễ bằng lời ngợi khen cho Đức Chúa Trời, nghĩa là bông trái của môi miếng xưng danh Ngài ra.",
        "en": "Through Jesus, therefore, let us continually offer to God a sacrifice of praise, the fruit of lips that confess His name."
      },
      {
        "verse": 16,
        "vi": "Chớ quên việc lành và lòng bố thí, vì sự tế lễ dường ấy đẹp lòng Đức Chúa Trời.",
        "en": "And do not neglect to do good and to share with others, for with such sacrifices God is pleased."
      },
      {
        "verse": 17,
        "vi": "Hãy vâng lời kẻ dắt dẫn anh em và chịu phục các người ấy, bởi các người ấy tỉnh thức về linh hồn anh em, dường như phải khai trình, hầu cho các người ấy lấy lòng vui mừng mà làm xong chức vụ mình, không phàn nàn chi, vì ấy chẳng ích lợi gì cho anh em.",
        "en": "Obey your leaders and submit to them, for they watch over your souls as those who must give an account. To this end, allow them to lead with joy and not with grief, for that would be of no advantage to you."
      },
      {
        "verse": 18,
        "vi": "Hãy cầu nguyện cho chúng tôi, vì chúng tôi biết mình chắc có lương tâm tốt, muốn ăn ở trọn lành trong mọi sự.",
        "en": "Pray for us; we are convinced that we have a clear conscience and desire to live honorably in every way."
      },
      {
        "verse": 19,
        "vi": "Tôi lại nài xin anh em cầu nguyện đi, để tôi đến cùng anh em cho sớm hơn.",
        "en": "And I especially urge you to pray that I may be restored to you soon."
      },
      {
        "verse": 20,
        "vi": "Đức Chúa Trời bình an, là Đấng bởi huyết giao ước đời đời mà đem Đấng chăn chiên lớn là Đức Chúa Jêsus chúng ta ra khỏi từ trong kẻ chết,",
        "en": "Now may the God of peace, who through the blood of the eternal covenant brought back from the dead our Lord Jesus, that great Shepherd of the sheep,"
      },
      {
        "verse": 21,
        "vi": "nguyền xin Ngài bởi Đức Chúa Jêsus Christ khiến anh em nên trọn vẹn trong mọi sự lành, đặng làm thành ý muốn Ngài, và làm ra sự đẹp ý Ngài trong chúng ta; sự vinh hiển đáng về Ngài đời đời vô cùng! A-men.",
        "en": "equip you with every good thing to do His will. And may He accomplish in us what is pleasing in His sight through Jesus Christ, to whom be glory forever and ever. Amen."
      },
      {
        "verse": 22,
        "vi": "Hỡi anh em, xin hãy vui lòng nhận lấy những lời khuyên bảo nầy; ấy tôi đã viết vắn tắt cho anh em vậy.",
        "en": "I urge you, brothers, to bear with my word of exhortation, for I have only written to you briefly."
      },
      {
        "verse": 23,
        "vi": "Hãy biết rằng anh em chúng ta là Ti-mô-thê đã được thả ra; nếu người sớm đến, tôi sẽ cùng người đi thăm anh em.",
        "en": "Be aware that our brother Timothy has been released. If he arrives soon, I will come with him to see you."
      },
      {
        "verse": 24,
        "vi": "Hãy chào thăm mọi người dắt dẫn anh em và hết thảy các thánh đồ. Các thánh đồ ở Y-ta-li gởi lời thăm anh em.",
        "en": "Greet all your leaders and all the saints. Those from Italy send you greetings."
      },
      {
        "verse": 25,
        "vi": "Nguyền xin ân điển ở với anh em hết thảy!",
        "en": "Grace be with all of you."
      }
    ]
  },
  {
    "id": "1co-13",
    "book": "I Cô-rinh-tô",
    "chapter": 13,
    "title": "Sống Đổi Mới",
    "verses": [
      {
        "verse": 1,
        "vi": "Dầu tôi nói được các thứ tiếng loài người và thiên sứ, nếu không có tình yêu thương, thì tôi chỉ như đồng kêu lên hay là chập chỏa vang tiếng.",
        "en": "If I speak in the tongues of men and of angels, but have not love, I am only a ringing gong or a clanging cymbal."
      },
      {
        "verse": 2,
        "vi": "Dầu tôi được ơn nói tiên tri, cùng biết đủ các sự mầu nhiệm, và mọi sự hay biết; dầu tôi có cả đức tin đến nỗi dời núi được, nhưng không có tình yêu thương, thì tôi chẳng ra gì.",
        "en": "If I have the gift of prophecy and can fathom all mysteries and all knowledge, and if I have absolute faith so as to move mountains, but have not love, I am nothing."
      },
      {
        "verse": 3,
        "vi": "Dầu tôi phân phát gia tài để nuôi kẻ nghèo khó, lại bỏ thân mình để chịu đốt, song không có tình yêu thương, thì điều đó chẳng ích chi cho tôi.",
        "en": "If I give all I possess to the poor and exult in the surrender of my body, but have not love, I gain nothing."
      },
      {
        "verse": 4,
        "vi": "Tình yêu thương hay nhịn nhục; tình yêu thương hay nhân từ; tình yêu thương chẳng ghen tị, chẳng khoe mình, chẳng lên mình kiêu ngạo,",
        "en": "Love is patient, love is kind. It does not envy, it does not boast, it is not proud."
      },
      {
        "verse": 5,
        "vi": "chẳng làm điều trái phép, chẳng kiếm tư lợi, chẳng nóng giận, chẳng nghi ngờ sự dữ,",
        "en": "It is not rude, it is not self-seeking, it is not easily angered, it keeps no account of wrongs."
      },
      {
        "verse": 6,
        "vi": "chẳng vui về điều không công bình, nhưng vui trong lẽ thật.",
        "en": "Love takes no pleasure in evil, but rejoices in the truth."
      },
      {
        "verse": 7,
        "vi": "Tình yêu thương hay dung thứ mọi sự, tin mọi sự, trông cậy mọi sự, nín chịu mọi sự.",
        "en": "It bears all things, believes all things, hopes all things, endures all things."
      },
      {
        "verse": 8,
        "vi": "Tình yêu thương chẳng hề hư mất bao giờ. Các lời tiên tri sẽ hết, sự ban cho nói tiếng lạ sẽ thôi, sự thông biết hầu bị bỏ.",
        "en": "Love never fails. But where there are prophecies, they will cease; where there are tongues, they will be restrained; where there is knowledge, it will be dismissed."
      },
      {
        "verse": 9,
        "vi": "Vì chưng chúng ta hiểu biết chưa trọn vẹn, nói tiên tri cũng chưa trọn vẹn;",
        "en": "For we know in part and we prophesy in part,"
      },
      {
        "verse": 10,
        "vi": "song lúc sự trọn lành đã đến, thì sự chưa được trọn lành sẽ bị bỏ.",
        "en": "but when the perfect comes, the partial passes away."
      },
      {
        "verse": 11,
        "vi": "Khi tôi còn là con trẻ, tôi nói như con trẻ, tư tưởng như con trẻ, suy xét như con trẻ; khi tôi đã thành nhân, bèn bỏ những điều thuộc về con trẻ.",
        "en": "When I was a child, I talked like a child, I thought like a child, I reasoned like a child. When I became a man, I set aside childish ways."
      },
      {
        "verse": 12,
        "vi": "Ngày nay chúng ta xem như trong một cái gương, cách mập mờ: đến bấy giờ chúng ta sẽ thấy hai mặt đối nhau; ngày nay tôi biết chưa hết: đến bấy giờ tôi sẽ biết như Chúa đã biết tôi vậy.",
        "en": "Now we see but a dim reflection as in a mirror; then we shall see face to face. Now I know in part; then I shall know fully, even as I am fully known."
      },
      {
        "verse": 13,
        "vi": "Nên bây giờ còn có ba điều nầy: đức tin, sự trông cậy, tình yêu thương; nhưng điều trọng hơn trong ba điều đó là tình yêu thương.",
        "en": "And now these three remain: faith, hope, and love; but the greatest of these is love."
      }
    ]
  }
];

export const STUDY_QUESTIONS: StudyQuestion[] = [
  // Bài 1 — Địa Vị Mới (Rô-ma 10) — PHẦN 2: QUAN SÁT
  {
    id: 'q-rom10-1',
    chapterId: 'rom-10',
    kind: 'multi',
    tag: 'Quan sát · Tương phản',
    refLabel: '10:3–4',
    linkedVerses: [3, 4],
    prompt: 'Trong câu 3–4, Phao-lô đặt hai hướng sống nào đối lập nhau?',
    options: [
      { id: 'a', label: 'Tự lập sự công bình của riêng mình', isCorrect: true },
      { id: 'b', label: 'Thuận phục sự công bình đến từ Đức Chúa Trời', isCorrect: true },
      { id: 'c', label: 'Làm thật nhiều phép lạ hơn người khác', isCorrect: false },
    ],
    insight: 'Đây là cấu trúc Tương phản (nhưng/chẳng): tự gồng lập công bình riêng vs. thuận phục sự công bình trong Đấng Christ.',
  },
  {
    id: 'q-rom10-2',
    chapterId: 'rom-10',
    kind: 'cloze',
    tag: 'Quan sát · Neo câu gốc',
    refLabel: '10:9–10',
    linkedVerses: [9, 10],
    prompt: 'Chạm từ khóa chính để hoàn thiện câu bản lề của đoạn:',
    clozeTemplate: 'Vậy nếu miệng ngươi {{0}} Đức Chúa Jêsus ra, và {{1}} ngươi tin rằng Đức Chúa Trời đã khiến Ngài sống lại từ kẻ chết, thì ngươi sẽ được cứu.',
    clozeBlanks: ['xưng', 'lòng'],
    clozeBank: ['xưng', 'lòng', 'cầu', 'mắt'],
    insight: 'Phao-lô gắn kết hai yếu tố bên ngoài (miệng xưng) và bên trong (lòng tin) như một tổng thể.',
  },
  {
    id: 'q-rom10-3',
    chapterId: 'rom-10',
    kind: 'reflection',
    tag: 'Quan sát · Đặt câu hỏi',
    refLabel: '10:14–17',
    linkedVerses: [14, 15, 17],
    prompt: 'Một chi tiết nào trong câu 14–17 khiến bạn tò mò hoặc bất ngờ nhất? Hãy trích câu đó và viết 1 câu hỏi “Vì sao…?”.',
    placeholder: 'Ví dụ: Vì sao đức tin lại đến từ sự lắng nghe chứ không chỉ nhìn thấy?',
  },

  // Bài 2 — Giao Ước Mới (Hê-bơ-rơ 13) — PHẦN 2: QUAN SÁT
  {
    id: 'q-heb13-1',
    chapterId: 'heb-13',
    kind: 'multi',
    tag: 'Quan sát · Tái hiện',
    refLabel: '13:1–3',
    linkedVerses: [1, 2, 3],
    prompt: 'Những hành động cụ thể nào xuất hiện liên tiếp trong đoạn 13:1–3?',
    options: [
      { id: 'a', label: 'Giữ lòng yêu thương anh em', isCorrect: true },
      { id: 'b', label: 'Tiếp đãi khách lạ', isCorrect: true },
      { id: 'c', label: 'Nhớ đến người bị xiềng xích / khổ nạn', isCorrect: true },
      { id: 'd', label: 'Tìm nơi vắng vẻ tách biệt hoàn toàn', isCorrect: false },
    ],
    insight: 'Tác giả bắt đầu chương kết bằng loạt hành động yêu thương rất đời thường và cụ thể hướng về cộng đồng.',
  },
  {
    id: 'q-heb13-2',
    chapterId: 'heb-13',
    kind: 'cloze',
    tag: 'Quan sát · Neo câu gốc',
    refLabel: '13:8',
    linkedVerses: [5, 6, 8],
    prompt: 'Chạm từ khóa chính để hoàn thiện câu neo của chương:',
    clozeTemplate: 'Đức Chúa Jêsus Christ hôm qua, ngày nay, và cho đến {{0}} không hề {{1}}.',
    clozeBlanks: ['đời đời', 'thay đổi'],
    clozeBank: ['đời đời', 'thay đổi', 'tuần sau', 'biến mất'],
    insight: 'Sự bất biến của Đấng Christ là nền móng đứng ngay sau lời hứa “Ta chẳng lìa ngươi đâu” (câu 5).',
  },
  {
    id: 'q-heb13-3',
    chapterId: 'heb-13',
    kind: 'reflection',
    tag: 'Quan sát · Đặt câu hỏi',
    refLabel: '13:15–16',
    linkedVerses: [15, 16],
    prompt: 'Trong câu 15–16, tác giả gọi điều gì là “của lễ”? Viết 1 câu hỏi bạn muốn hiểu sâu hơn khi xem video.',
    placeholder: 'Ví dụ: Vì sao “làm việc thiện” và “giúp đỡ nhau” lại được xem là của lễ?',
  },

  // Bài 3 — Sống Đổi Mới (I Cô-rinh-tô 13) — PHẦN 2: QUAN SÁT
  {
    id: 'q-1co13-1',
    chapterId: '1co-13',
    kind: 'choice',
    tag: 'Quan sát · Đóng khung',
    refLabel: '13:1–3',
    linkedVerses: [1, 2, 3],
    prompt: 'Điểm chung lặp lại ở cuối cả 3 câu 1, 2, 3 khi “không có tình yêu thương” là gì?',
    options: [
      { id: 'a', label: 'Trở nên vô ích / chẳng là gì cả', isCorrect: true },
      { id: 'b', label: 'Vẫn có giá trị nếu làm đủ nhiều', isCorrect: false },
      { id: 'c', label: 'Chỉ áp dụng cho người lãnh đạo', isCorrect: false },
    ],
    insight: 'Cấu trúc Tái hiện (lặp ý “không có tình yêu thương → chẳng ra gì”) nhấn mạnh tình yêu là điều kiện nền tảng.',
  },
  {
    id: 'q-1co13-2',
    chapterId: '1co-13',
    kind: 'cloze',
    tag: 'Quan sát · Neo câu gốc',
    refLabel: '13:13',
    linkedVerses: [13],
    prompt: 'Chạm 2 từ khóa chính khép lại bài thơ về tình yêu thương:',
    clozeTemplate: 'Nên bây giờ còn có ba điều nầy: đức tin, sự {{0}}, tình yêu thương; nhưng điều trọng hơn cả trong ba điều đó là {{1}}.',
    clozeBlanks: ['trông cậy', 'tình yêu thương'],
    clozeBank: ['trông cậy', 'tình yêu thương', 'tri thức', 'quyền năng'],
    insight: 'Cả chương đi theo cấu trúc Cao trào (Climax), đặt tình yêu thương ở vị trí cao nhất và còn lại mãi.',
  },
  {
    id: 'q-1co13-3',
    chapterId: '1co-13',
    kind: 'reflection',
    tag: 'Quan sát · Đặt câu hỏi',
    refLabel: '13:4–7',
    linkedVerses: [4, 5, 6, 7],
    prompt: 'Một đặc tính nào của tình yêu thương ở câu 4–7 làm bạn khựng lại nhất? Trích câu đó và đặt 1 câu hỏi ngắn.',
    placeholder: 'Ví dụ: “Không tìm lợi riêng” nghĩa là sao trong công việc và quan hệ hiện nay?',
  },
];

export const ROADMAP_LESSONS: RoadmapLesson[] = [
  {
    id: 'lesson-dia-vi-moi',
    index: 1,
    title: 'Địa Vị Mới',
    subtitle: 'Rô-ma · Đoạn 10',
    chapterId: 'rom-10',
    videoId: 'vid-rom-10',
    quip: 'Khám phá Địa Vị Mới! ✨',
  },
  {
    id: 'lesson-giao-uoc-moi',
    index: 2,
    title: 'Giao Ước Mới',
    subtitle: 'Hê-bơ-rơ · Đoạn 13',
    chapterId: 'heb-13',
    videoId: 'vid-heb-13',
    quip: 'Trải nghiệm Giao Ước Mới!',
  },
  {
    id: 'lesson-song-doi-moi',
    index: 3,
    title: 'Sống Đổi Mới',
    subtitle: 'I Cô-rinh-tô · Đoạn 13',
    chapterId: '1co-13',
    videoId: 'vid-1co-13',
    quip: 'Sống cuộc đời được biến đổi!',
  },
];

export const VIDEO_LESSONS: VideoLesson[] = [
  {
    id: 'vid-rom-10',
    youtubeId: '9RU98lyPmSQ',
    title: 'Rô-ma — Nguyên Tắc 10: Đời Sống Mới Trong Đấng Christ',
    reference: 'Địa Vị Mới · Rô-ma 10',
    chapterId: 'rom-10',
    durationSec: 420,
    cues: [],
  },
  {
    id: 'vid-heb-13',
    youtubeId: 'rPXNc5JI6KY',
    title: 'Hê-bơ-rơ — Nguyên Tắc 13: Trải Nghiệm Giao Ước Mới',
    reference: 'Giao Ước Mới · Hê-bơ-rơ 13',
    chapterId: 'heb-13',
    durationSec: 420,
    cues: [],
  },
  {
    id: 'vid-1co-13',
    youtubeId: 'Oib5sVxEyYs',
    title: 'I Cô-rinh-tô — Nguyên Tắc 13: Sống Cuộc Đời Được Biến Đổi',
    reference: 'Sống Đổi Mới · I Cô-rinh-tô 13',
    chapterId: '1co-13',
    durationSec: 420,
    cues: [],
  },
];

export const VIDEO_QUESTIONS: VideoQuestion[] = [
  // Video 1 — Địa Vị Mới
  {
    id: 'vq-rom10-1',
    videoId: 'vid-rom-10',
    kind: 'choice',
    tag: 'Giải nghĩa · Bối cảnh',
    refLabel: 'Video · 1',
    prompt: 'Hiểu lầm nào phổ biến nhất khi người trẻ nghĩ về “địa vị mới” trong Đấng Christ?',
    options: [
      { id: 'a', label: 'Phải sống hoàn hảo bằng sức mình rồi Chúa mới chấp nhận', isCorrect: true },
      { id: 'b', label: 'Ân điển là món quà nhận bởi đức tin, rồi dẫn đến đời sống mới', isCorrect: false },
      { id: 'c', label: 'Đức tin chỉ cần cảm xúc thoáng qua là đủ', isCorrect: false },
    ],
    insight: 'Video nhấn mạnh: ta bước đi từ địa vị được chấp nhận trong Đấng Christ, chứ không phải gồng mình để đổi lấy sự chấp nhận đó.',
  },
  {
    id: 'vq-rom10-2',
    videoId: 'vid-rom-10',
    kind: 'reflection',
    tag: 'Liên kết · Đời sống',
    refLabel: 'Video · 2',
    prompt: 'Nếu sống thật theo địa vị mới trước trưa mai (không cố gồng để tự chứng minh), bạn muốn buông 1 áp lực nào?',
    placeholder: 'Viết 1–2 câu rất thật cho tuần này...',
  },

  // Video 2 — Giao Ước Mới
  {
    id: 'vq-heb13-1',
    videoId: 'vid-heb-13',
    kind: 'choice',
    tag: 'Giải nghĩa · Bối cảnh',
    refLabel: 'Video · 1',
    prompt: 'Theo video, điều gì phân biệt rõ nhất cách sống dưới “giao ước mới”?',
    options: [
      { id: 'a', label: 'Sống nương cậy ân điển và tình yêu Chúa trong hành động thực tế mỗi ngày', isCorrect: true },
      { id: 'b', label: 'Giữ đúng mọi nghi thức hình thức để không bị phạt', isCorrect: false },
      { id: 'c', label: 'Tự tách mình khỏi những người đang gặp khó khăn', isCorrect: false },
    ],
    insight: 'Giao ước mới không chỉ là lý thuyết thần học, mà hiện ra rõ nhất qua sự an nghỉ, lòng biết ơn và tình yêu thương anh em.',
  },
  {
    id: 'vq-heb13-2',
    videoId: 'vid-heb-13',
    kind: 'reflection',
    tag: 'Liên kết · Đời sống',
    refLabel: 'Video · 2',
    prompt: 'Chọn 1 người đang mệt mỏi hoặc cô đơn xung quanh bạn — tuần này bạn có thể làm 1 hành động cụ thể nào cho họ?',
    placeholder: 'Ví dụ: nhắn hỏi thăm, rủ đi cà phê hoặc lắng nghe không phán xét...',
  },

  // Video 3 — Sống Đổi Mới
  {
    id: 'vq-1co13-1',
    videoId: 'vid-1co-13',
    kind: 'choice',
    tag: 'Giải nghĩa · Bối cảnh',
    refLabel: 'Video · 1',
    prompt: 'Động lực nào giúp một người trưởng thành thực sự sống đổi mới bền vững nhất?',
    options: [
      { id: 'a', label: 'Được thúc đẩy bởi tình yêu thương và ân điển của Đấng Christ', isCorrect: true },
      { id: 'b', label: 'Sợ bị người khác đánh giá hoặc chê trách', isCorrect: false },
      { id: 'c', label: 'Cố giữ hình ảnh hoàn hảo bên ngoài', isCorrect: false },
    ],
    insight: 'Áp lực và nghĩa vụ chỉ tạo thay đổi bề mặt; tình yêu thương thật mới chạm tới tấm lòng và bền lâu.',
  },
  {
    id: 'vq-1co13-2',
    videoId: 'vid-1co-13',
    kind: 'reflection',
    tag: 'Liên kết · Đời sống',
    refLabel: 'Video · 2',
    prompt: 'Trong các đặc tính kiên nhẫn, nhân từ, không nóng giận — bạn muốn tập sống thật điều nào trước ngày mai?',
    placeholder: 'Chọn 1 tình huống rất cụ thể trong gia đình hoặc công việc...',
  },
];
