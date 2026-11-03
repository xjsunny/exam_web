// 真题结构 Mock：与后端 /api/v1/exam 返回完全同构（snake_case），
// 未接后端（VITE_REAL_EXAM_API=false）或联调离线时由 api.fetchExam 直接归一化后使用。
// 接后端后本文件仅作类型参考，真实数据以接口为准。

export const EXAM_TOTAL = 140 * 60 // 备用计时；真实以 paper.duration_min 为准

export const MOCK_EXAM = {
  paper: {
    id: 1,
    title: '2025年6月CET-6 第1套',
    level: 'CET-6',
    year: 2025,
    month: 6,
    set: 1,
    total_score: 710,
    duration_min: 140
  },
  parts: [
    {
      no: 1,
      name: 'Writing',
      time_limit: 30,
      score: 106.5,
      directions: 'Directions: For this part, you are allowed 30 minutes to write an essay. You should write at least 150 words but no more than 200 words.',
      sections: [],
      materials: [
        {
          item_no: null,
          type: 'writing',
          name: '',
          title: 'Part I Writing',
          content: 'For this part, you are allowed 30 minutes to write an essay on the importance of lifelong learning. You should write at least 150 words but no more than 200 words.',
          content_trans: '',
          word_bank: null,
          glossary: [],
          questions: [
            {
              seq: 56,
              type: 'writing',
              stem: 'For this part, you are allowed 30 minutes to write an essay on the importance of lifelong learning.',
              options: [],
              answer: '',
              explanation: [
                { key: 'shenti', label: '审题', text: '主题：终身学习的重要性。可从知识更新、职业发展、个人成长三方面展开。' },
                { key: 'ref_essay', label: '参考范文', text: 'Lifelong learning is essential in a rapidly changing world...' }
              ],
              score: 106.5
            }
          ]
        }
      ]
    },
    {
      no: 2,
      name: 'Listening Comprehension',
      time_limit: 30,
      score: 248.5,
      directions: 'Directions: In this section, you will hear several passages. Both the passage and the questions will be spoken only once.',
      sections: [
        {
          no: 'A',
          question_type: 'choice',
          directions: 'In this section, you will hear two conversations. After each conversation, you will hear several questions.',
          materials: [
            {
              item_no: 1,
              type: 'conversation',
              name: 'Conversation One',
              title: 'Questions 1 to 2 are based on the conversation you have just heard.',
              content: 'M: Have you started your internship yet? W: Not yet. I am still deciding between the two offers...',
              content_trans: '男：你开始实习了吗？女：还没有，我还在两份录用通知之间犹豫……',
              word_bank: null,
              glossary: [],
              questions: [
                {
                  seq: 1,
                  type: 'choice',
                  stem: 'What is the woman trying to decide?',
                  options: [
                    { letter: 'A', text: 'Which internship offer to accept.' },
                    { letter: 'B', text: 'Whether to study abroad.' },
                    { letter: 'C', text: 'When to start her new job.' },
                    { letter: 'D', text: 'How to write her resume.' }
                  ],
                  answer: 'A',
                  explanation: [
                    { key: 'locate', label: '定位', text: '由 "deciding between the two offers" 可知她仍在两份录用通知之间犹豫。' }
                  ],
                  score: 7.1
                },
                {
                  seq: 2,
                  type: 'choice',
                  stem: 'What does the man suggest?',
                  options: [
                    { letter: 'A', text: 'Following her interest.' },
                    { letter: 'B', text: 'Choosing the higher salary.' },
                    { letter: 'C', text: 'Asking her professor.' },
                    { letter: 'D', text: 'Working part-time.' }
                  ],
                  answer: 'A',
                  explanation: [
                    { key: 'locate', label: '定位', text: '男士建议她 follow her interest，选 A。' }
                  ],
                  score: 7.1
                }
              ]
            }
          ]
        }
      ]
    },
    {
      no: 3,
      name: 'Reading Comprehension',
      time_limit: 40,
      score: 248.5,
      directions: 'Directions: There are three sections in this part. You should finish them in 40 minutes.',
      sections: [
        {
          no: 'A',
          question_type: 'word_choice',
          directions: 'In this section, there is a passage with ten blanks. Choose the best word from the word bank.',
          materials: [
            {
              item_no: 1,
              type: 'word_bank',
              name: '',
              title: '',
              content: 'Artificial intelligence is rapidly transforming the workplace. Many routine tasks can now be ___ by machines.',
              content_trans: '人工智能正在迅速改变职场。许多重复性工作如今可由机器完成。',
              word_bank: {
                A: 'performed',
                B: 'declined',
                C: 'celebrated',
                D: 'estimated'
              },
              glossary: [],
              questions: [
                {
                  seq: 26,
                  type: 'fill_blank',
                  stem: 'Many routine tasks can now be ___ by machines.',
                  options: [],
                  answer: 'A',
                  explanation: [
                    { key: 'grammar', label: '语法判断', text: '被动语态 be ___ by，需及物动词过去分词，选 performed。' }
                  ],
                  score: 3.55
                }
              ]
            }
          ]
        },
        {
          no: 'B',
          question_type: 'answer',
          directions: 'Match each statement with the paragraph that contains the information.',
          materials: [
            {
              item_no: 1,
              type: 'matching',
              name: '',
              title: '',
              content: 'A) Remote work has grown sharply... B) Companies are rethinking office design... C) Employee well-being is now a priority...',
              content_trans: '',
              word_bank: null,
              glossary: [],
              questions: [
                {
                  seq: 36,
                  type: 'statement_match',
                  stem: 'Companies are changing how offices are laid out.',
                  options: [],
                  answer: 'B',
                  explanation: [
                    { key: 'locate', label: '定位', text: 'rethinking office design 对应 B 段。' }
                  ],
                  score: 7.1
                }
              ]
            }
          ]
        },
        {
          no: 'C',
          question_type: 'choice',
          directions: 'There are passages in this section. Choose the best answer for each question.',
          materials: [
            {
              item_no: 1,
              type: 'careful_reading',
              name: 'Passage One',
              title: 'Questions 46 to 47 are based on the following passage.',
              content: 'Working from home has reshaped modern employment. A Stanford study found that remote workers reported higher job satisfaction and were 22% more productive.',
              content_trans: '居家办公重塑了现代就业。斯坦福大学研究发现，远程办公者满意度更高、效率提升 22%。',
              word_bank: null,
              glossary: [
                { word: 'reshape', pos: 'vt.', meaning: '重塑' },
                { word: 'satisfaction', pos: 'n.', meaning: '满意' }
              ],
              questions: [
                {
                  seq: 46,
                  type: 'choice',
                  stem: 'According to the Stanford study, remote workers were ____ than office-based peers.',
                  options: [
                    { letter: 'A', text: 'less satisfied' },
                    { letter: 'B', text: '22% more productive' },
                    { letter: 'C', text: '22% less productive' },
                    { letter: 'D', text: 'more likely to be promoted' }
                  ],
                  answer: 'B',
                  explanation: [
                    { key: 'locate', label: '定位', text: '原文 "22% more productive" 直接对应 B。' }
                  ],
                  score: 14.2
                },
                {
                  seq: 47,
                  type: 'choice',
                  stem: 'What do some managers worry about regarding remote work?',
                  options: [
                    { letter: 'A', text: 'It raises office costs.' },
                    { letter: 'B', text: 'It weakens team cohesion.' },
                    { letter: 'C', text: 'It reduces individual output.' },
                    { letter: 'D', text: 'It lengthens the commute.' }
                  ],
                  answer: 'B',
                  explanation: [
                    { key: 'locate', label: '定位', text: 'manager 担心 distance weakens team cohesion，选 B。' }
                  ],
                  score: 14.2
                }
              ]
            }
          ]
        }
      ],
      materials: []
    },
    {
      no: 4,
      name: 'Translation',
      time_limit: 30,
      score: 106.5,
      directions: 'Directions: Translate the following paragraph into English.',
      sections: [],
      materials: [
        {
          item_no: null,
          type: 'translation',
          name: '',
          title: 'Part IV Translation',
          content: '随着中国经济的持续发展，越来越多的外国人选择来华工作。他们不仅带来了先进的技术和管理经验，也促进了中外文化的交流与理解。',
          content_trans: '',
          word_bank: null,
          glossary: [],
          questions: [
            {
              seq: 57,
              type: 'translation',
              stem: '随着中国经济的持续发展，越来越多的外国人选择来华工作。',
              options: [],
              answer: '',
              explanation: [
                { key: 'ref_translation', label: '参考译文', text: 'With the sustained development of China\'s economy, more and more foreigners choose to work in China.' }
              ],
              score: 106.5
            }
          ]
        }
      ]
    }
  ]
}
