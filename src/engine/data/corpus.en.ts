/** English corpus for the mini-GPT. Parallel to corpus.uk.ts: the same topics, the same number of questions and answers. */
import type { Topic } from '../corpus.ts';

export const CORPUS_EN: Topic[] = [
  { q: ['Why is the sky blue?', 'Why does the sky look blue?', 'Explain why the sky is blue'], a: [
    'The sky is blue because air molecules scatter short blue waves more strongly than long red ones. This is called Rayleigh scattering.',
    'Sunlight contains all colors. Air scatters blue waves best, so we see a blue sky.',
    'Because of Rayleigh scattering: the atmosphere scatters blue light much more strongly than red.'] },
  { q: ['Why is the sunset red?', 'Why is the sun red in the evening?', 'Why is the sky red in the evening?'], a: [
    'In the evening light takes a longer path through the atmosphere. Blue waves are scattered on the way, and red ones reach us.',
    'At sunset blue light is scattered away, so mostly red light reaches our eyes.'] },
  { q: ['Why is grass green?', 'Why are leaves green?', 'Explain why grass is green'], a: [
    'Grass is green because of chlorophyll. It absorbs red and blue light and reflects green light.',
    'Leaves contain chlorophyll, which reflects green light and absorbs energy for photosynthesis.'] },
  { q: ['Why is water wet?', 'Why is water liquid?'], a: [
    'Water molecules attract each other and the surface, so water sticks to objects.',
    'Hydrogen bonds hold water molecules together, so water is liquid at room temperature.'] },
  { q: ['Why is the sea salty?', 'Why is sea water salty?', 'Where does the salt in the sea come from?'], a: [
    'Rivers wash salts out of rocks and carry them to the sea. Water evaporates, but the salt stays.',
    'The sea is salty because salt has been building up for millions of years: water evaporates and the salts remain.'] },
  { q: ['Why does it rain?', 'Where does rain come from?', 'How does rain form?'], a: [
    'Water evaporates, rises and forms clouds. When the drops become heavy, it rains.',
    'Vapor in the clouds gathers into drops. Heavy drops fall to the ground, and it rains.'] },
  { q: ['Why is snow white?', 'Explain why snow is white'], a: [
    'Snow crystals scatter all colors of light equally, so snow looks white.',
    'Snow is white because its crystals reflect all colors of light.'] },
  { q: ['What is photosynthesis?', 'How does photosynthesis work?'], a: [
    'Photosynthesis is a process in which plants turn light, water and carbon dioxide into sugar and oxygen.',
    'It is the way plants get energy: light turns water and carbon dioxide into sugar.'] },
  { q: ['What is gravity?', 'Why do things fall?', 'Why does an apple fall down?'], a: [
    'Gravity is the attraction between bodies that have mass. The Earth pulls us, so things fall down.',
    'The Earth attracts all bodies. This attraction is called gravity.'] },
  { q: ['Why does the moon shine?', 'Why is the moon bright?'], a: [
    'The moon has no light of its own. It reflects the light of the sun.',
    'We see the moon because it reflects sunlight.'] },
  { q: ['Why is the sun hot?', 'Why does the sun shine?'], a: [
    'In the core of the sun hydrogen turns into helium. This nuclear fusion releases a lot of energy.',
    'The sun shines because of nuclear fusion: hydrogen turns into helium and releases energy.'] },
  { q: ['How many planets are in the solar system?', 'How many planets are there?'], a: [
    'There are eight planets in the solar system.',
    'Eight: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune.'] },
  { q: ['What is the largest planet?', 'Which planet is the largest?'], a: [
    'The largest planet in the solar system is Jupiter.',
    'Jupiter. It is bigger than all the other planets together.'] },
  { q: ['What is the capital of Ukraine?', 'Name the capital of Ukraine'], a: ['The capital of Ukraine is Kyiv.', 'Kyiv is the capital of Ukraine.'] },
  { q: ['What is the capital of France?', 'Name the capital of France'], a: ['The capital of France is Paris.', 'Paris is the capital of France.'] },
  { q: ['What is the capital of Poland?', 'Name the capital of Poland'], a: ['The capital of Poland is Warsaw.', 'Warsaw is the capital of Poland.'] },
  { q: ['What is the capital of Japan?', 'Name the capital of Japan'], a: ['The capital of Japan is Tokyo.', 'Tokyo is the capital of Japan.'] },
  { q: ['Why do cats purr?', 'Why does a cat purr?'], a: [
    'Cats purr when they feel good. Sometimes purring also helps cats calm down.',
    'Most often a cat purrs with pleasure, but sometimes this is how it calms itself.'] },
  { q: ['Why do people sleep?', 'Why do people need sleep?', 'Why is sleep important?'], a: [
    'During sleep the brain stores memories and the body restores its strength.',
    'Sleep is needed so that the brain and body recover and memories are saved.'] },
  { q: ['Why can birds fly?', 'How do birds fly?'], a: [
    'Birds’ wings create lift, and light bones reduce their weight.',
    'Birds have light bones, strong muscles and wings that create lift.'] },
  { q: ['How does a plane fly?', 'Why does a plane fly?', 'Why does a plane not fall?'], a: [
    'The wing pushes air down, and this creates lift. The engine gives speed.',
    'The engine speeds the plane up, and the wings create lift that keeps it in the air.'] },

  { q: ['What is artificial intelligence?', 'What is AI?', 'Explain what artificial intelligence is'], a: [
    'Artificial intelligence is software that solves problems which usually require human thinking.',
    'It is a field that builds systems able to learn, understand language and make decisions.'] },
  { q: ['What is machine learning?', 'What does machine learning mean?', 'How does machine learning work?'], a: [
    'Machine learning is a way to build a program from examples instead of rules: the model finds patterns in the data by itself.',
    'The model gets examples, compares its answer with the correct one and changes its weights to reduce the error.'] },
  { q: ['What is a neural network?', 'How does a neural network work?', 'Explain what a neural network is'], a: [
    'A neural network is layers of simple functions. Each neuron multiplies inputs by weights, adds a bias and passes the result on.',
    'It is a function with many weights. During training the weights change so that the error gets smaller.'] },
  { q: ['What is deep learning?', 'What does deep learning mean?'], a: [
    'Deep learning is machine learning with neural networks that have many layers.',
    'It is neural networks with many layers: each layer finds more complex features than the previous one.'] },
  { q: ['What is a transformer?', 'What is a transformer model?', 'How does a transformer work?'], a: [
    'A transformer is a neural network architecture in which tokens exchange information through attention.',
    'It is many identical layers. Each layer has attention, which mixes tokens, and a network that processes every token.'] },
  { q: ['What is attention in a neural network?', 'What is attention?', 'How does attention work?'], a: [
    'Attention lets every token look at the previous tokens and take the information it needs from them.',
    'A token compares its query with the keys of other tokens and collects their values with attention weights.'] },
  { q: ['What is a token?', 'What are tokens?', 'Explain what a token is'], a: [
    'A token is a piece of text: a word, part of a word or a sign. The model sees token numbers, not letters.',
    'It is the smallest piece of text the model works with. Each token has its own number.'] },
  { q: ['What is tokenization?', 'Why do we need tokenization?'], a: [
    'Tokenization splits text into tokens and replaces each token with its number in the vocabulary.',
    'The model works with numbers, so the text is first split into tokens with numbers.'] },
  { q: ['What is an embedding?', 'What are embeddings?', 'Why do we need embeddings?'], a: [
    'An embedding is a vector of numbers that describes the meaning of a word. Similar words have close vectors.',
    'It is a point in a space of meanings: the closer two points are, the more similar the meaning.'] },
  { q: ['What is an LLM?', 'What is a large language model?', 'How does a large language model work?', 'How does an LLM work?'], a: [
    'A large language model is a neural network that predicts the next token of a text.',
    'It reads text as tokens, computes probabilities of the next token, picks one and repeats the loop.'] },
  { q: ['What is model temperature?', 'Why do we need temperature?', 'What does temperature do?'], a: [
    'Temperature controls randomness. Low temperature makes the answer predictable, and high temperature makes it diverse.',
    'Before a token is picked, the logits are divided by the temperature. The higher it is, the flatter the distribution.'] },
  { q: ['What is a hallucination?', 'Why does a model hallucinate?', 'Why does a model make mistakes?'], a: [
    'A hallucination is a confident but wrong answer. The model picks likely text and does not check facts.',
    'The model predicts text that looks true. If it lacks knowledge, it makes things up.'] },
  { q: ['What is RAG?', 'How does RAG work?', 'Why do we need RAG?'], a: [
    'RAG first searches for the right documents, adds them to the context, and then the model writes an answer.',
    'It is search plus generation: the model answers from the documents it found, not only from memory.'] },
  { q: ['What is a context window?', 'What is the context of a model?'], a: [
    'A context window is the number of tokens the model sees at one time.',
    'It is the working memory of the model. Everything that does not fit into the window is invisible to it.'] },
  { q: ['What is an agent?', 'What is an AI agent?', 'How does an AI agent work?'], a: [
    'An agent is a model that plans a step in a loop, calls a tool, reads the result and decides what to do next.',
    'It is a language model with tools and a goal: it acts, checks the result and repeats.'] },
  { q: ['What is a gradient?', 'Why do we need a gradient?', 'What is gradient descent?'], a: [
    'A gradient shows how the error changes if each weight is changed a little. Gradient descent takes a step in the opposite direction.',
    'It is the direction in which the error grows fastest. Training moves the weights in the opposite direction.'] },
  { q: ['How is a model trained?', 'How is a neural network trained?', 'How does a model learn?'], a: [
    'The model makes a prediction, measures the error, computes gradients and changes the weights a little. It does this millions of times.',
    'First a forward pass, then the loss function, backpropagation and an optimizer step.'] },
  { q: ['What is overfitting?', 'What does overfitting mean?'], a: [
    'Overfitting is when a model has memorized the examples but works badly on new data.',
    'The model learned noise instead of a pattern: it is good on training data and bad on new data.'] },
  { q: ['What are model weights?', 'What are model parameters?'], a: [
    'Weights are numbers the model learned during training. They do not change while it answers.',
    'Parameters are all the numbers of the model that training changes. They store its knowledge.'] },
  { q: ['Why do we need a GPU?', 'Why does AI need a GPU?', 'What is a GPU?'], a: [
    'A GPU has thousands of simple cores that multiply matrices in parallel. This is exactly what neural networks need.',
    'A neural network is mostly matrix multiplication, and a GPU does it in parallel and fast.'] },
  { q: ['What is quantization?', 'Why do we need quantization?'], a: [
    'Quantization stores weights with lower precision, for example in eight bits. The model takes less memory.',
    'It is compression of weights: fewer bits per number, less memory, slightly lower accuracy.'] },

  { q: ['What is Java?', 'What is Java used for?'], a: [
    'Java is a programming language with strict types. A program runs on the JVM virtual machine.',
    'It is a language and a platform: code is compiled into bytecode, which the JVM executes.'] },
  { q: ['What is the JVM?', 'How does the JVM work?'], a: [
    'The JVM is a virtual machine that executes Java bytecode and cleans up memory by itself.',
    'The JVM reads bytecode, compiles hot methods into machine code and manages memory.'] },
  { q: ['What is Spring Boot?', 'Why do we need Spring Boot?'], a: [
    'Spring Boot is a framework that quickly creates a ready to run service in Java.',
    'It configures Spring automatically, embeds a server and reduces the amount of configuration.'] },
  { q: ['What are microservices?', 'Why do we need microservices?'], a: [
    'Microservices are a system of small independent services that talk over the network.',
    'It is an architecture in which every service has one job and is deployed separately.'] },
  { q: ['What is a database?', 'Why do we need a database?'], a: [
    'A database is a system that stores data and quickly finds it by a query.',
    'It stores data safely, supports transactions and indexes.'] },
  { q: ['What is a database index?', 'Why do we need an index?'], a: [
    'An index is an extra structure that quickly finds rows without scanning the whole table.',
    'It works like the contents page of a book: the database knows at once where the row is.'] },
  { q: ['What is a transaction?', 'Why do we need a transaction?'], a: [
    'A transaction is a group of changes that is either applied completely or not applied at all.',
    'It guarantees that data will not be left in a broken state if something goes wrong.'] },
  { q: ['What is a cache?', 'Why do we need a cache?'], a: [
    'A cache is fast memory for results that are needed often.',
    'It keeps a ready result so that it is not computed again.'] },
  { q: ['What is an API?', 'Why do we need an API?'], a: [
    'An API is an agreement on how one program calls another.',
    'It is a set of requests and responses that programs use to communicate.'] },
  { q: ['What is Kafka?', 'Why do we need Kafka?'], a: [
    'Kafka is an event log: some services write messages, and others read them at their own pace.',
    'It is a system for event streams that stores messages in order in partitions.'] },
  { q: ['What is Docker?', 'Why do we need Docker?'], a: [
    'Docker packs a program with its dependencies into a container that works the same everywhere.',
    'It is a tool for containers: a program and its dependencies run in isolation.'] },
  { q: ['What is recursion?', 'Explain recursion'], a: [
    'Recursion is when a function calls itself until it reaches a simple case.',
    'To understand recursion, you must first understand recursion.'] },
  { q: ['What is a hash table?', 'How does a HashMap work?'], a: [
    'A HashMap computes the hash of a key and at once finds the cell where the value is.',
    'It is a structure that finds a value by its key in constant time on average.'] },

  { q: ['Hello!', 'Hello', 'Hi!', 'Good day!'], a: [
    'Hello! I am a small language model. Ask me something simple.',
    'Hi! How can I help you?'] },
  { q: ['Who are you?', 'What are you?', 'What can you do?'], a: [
    'I am a small language model that runs in your browser. I know only a few dozen topics.',
    'I am a mini model for learning. I show how a large language model works, but I know very little.'] },
  { q: ['How are you?', 'How are you doing?'], a: [
    'Fine! My weights are in place and my logits are normal.',
    'All good. I am ready to predict the next token.'] },
  { q: ['Thank you!', 'Thanks', 'Thank you very much!'], a: ['You are welcome! Ask me something else.', 'My pleasure! Happy to help.'] },
  { q: ['Tell me a joke', 'Tell a joke', 'Tell me a joke about programmers'], a: [
    'Why do programmers mix up Halloween and Christmas? Because Oct 31 equals Dec 25.',
    'There are 10 types of people: those who understand binary and those who do not.',
    'A tester walks into a bar and orders zero coffees.'] },
  { q: ['How much is two plus two?', 'How much is 2+2?', '2+2=?'], a: ['Two plus two is four.', 'Four.'] },
  { q: ['Are you conscious?', 'Are you intelligent?', 'Do you have feelings?'], a: [
    'I only multiply matrices and pick the next token.',
    'No. I am a small function that predicts text.'] },
  { q: ['How do I make coffee?', 'How to brew coffee?'], a: [
    'Grind the beans, pour hot water over them and wait four minutes.',
    'Take fresh beans, grind them, add hot water and let it brew.'] },
  { q: ['How do I learn programming?', 'How do I become a programmer?'], a: [
    'Pick one language, write code every day and build small projects.',
    'Read other people’s code, write your own and do not be afraid of mistakes.'] },
];
