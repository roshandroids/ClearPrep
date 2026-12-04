import type {Reading,Writing,Block} from './content';
type Row = [string,string,string,string,string];
const paragraph = (text:string,label?:string):Block=>({type:'paragraph',text,...(label?{label}:{})});
function reading(id:string,title:string,format:Reading['format'],minutes:number,blocks:Block[],rows:Row[],reply?:string):Reading {
  return {schemaVersion:1,id,title,skill:'reading',format,minutes,blocks,
    groups:[...rows.flatMap(([prompt],i)=>prompt?[{kind:'question' as const,template:prompt+' {q'+(i+1)+'}'}]:[]),...(reply?[{kind:'reply' as const,template:reply}]:[])],
    items:rows.map(([,answer,other,third,explanation],i)=>{
      const choices = [answer,other,third];
      const rotation = (i*2+1)%3;
      choices.push(...choices.splice(0,rotation));
      const options = choices.map((label,j)=>({id:'option-'+(j+1),label}));
      return {id:'q'+(i+1),options,correctOptionId:options.find(option=>option.label===answer)!.id,explanation};
    })};
}
export const readingBank = [
reading('repair-cafe','A Saturday repair café','correspondence',11,[paragraph(`Subject: Saturday's repair café

Hi Noor,

Thanks for volunteering at the repair café on Saturday, May 16. The library is replacing its entrance doors, so we will use the Mill Street community hall instead. Volunteers should arrive at 8:30 a.m. to set up. Visitors can check in from 9:30 a.m. until noon, although repairs may continue until 1 p.m.

Could you run the intake desk? Ask each visitor to describe the problem before assigning them a numbered ticket. We can handle clothing and small household appliances, but we cannot accept anything powered by gasoline. Visitors should bring one item each. We have repair tools on site, but anyone bringing an appliance should bring its power cord.

Eli is bringing sandwiches. Tell him by Thursday if you need a vegetarian lunch. If you have to cancel, text me directly so I can arrange cover.

Thanks,
Marta`)],[
['Why did the location change?','The library is replacing its doors','The hall has more tools','The library is hosting a book sale','Marta says the library is replacing its entrance doors.'],
['When should Noor arrive?','8:30 a.m.','9:30 a.m.','Noon','Volunteers arrive an hour before visitor check-in opens.'],
['What comes before assigning a ticket?','Asking about the problem','Collecting the power cord','Calling the repair volunteer','Marta explicitly puts the problem description first.'],
['Which item must the desk turn away?','A gasoline-powered trimmer','A jacket with a broken zipper','A toaster with a power cord','The café excludes gasoline-powered items.'],
['What ends at noon?','Visitor check-in','All repairs','Volunteer setup','Check-in closes at noon, while repairs may continue until 1 p.m.'],
['How should Noor report a cancellation?','Text Marta','Email Eli','Call the library','Marta asks Noor to text her directly.'],
['','Mill Street community hall','library','sports centre','The hall is the replacement venue.'],
['','intake desk','sewing station','lunch counter','Marta asks Noor to run intake.'],
['','one','two','three','Each visitor may bring one item.'],
['','power cord','tool kit','owner’s manual','The visitor must supply the cord.'],
['','Thursday','Friday','Saturday','Lunch preferences are due Thursday.']
], 'Hi Marta, I’ll meet you at the {q7}. I can run the {q8}. I’ll remind visitors to bring {q9} item each and to include the {q10} for appliances. I’ll contact Eli by {q11} about lunch. —Noor'),
reading('garden-visit','A visit to Cedar Court Garden','correspondence',11,[paragraph(`Subject: Your class visit on October 8

Hello Devon,

We can host your class at Cedar Court Garden on October 8. Come through the east gate because the west path is being resurfaced. I can meet you at 10 a.m. beside the greenhouse. Our volunteer guide must leave at 11:15, so we will do the tour before the planting activity.

Please divide your 24 students into groups of six before arriving. We provide gloves and hand trowels, but students should wear shoes they can get muddy. For lunch, the picnic shelter is reserved from noon to 12:45. Bring refillable bottles and use the tap by the shed.

If heavy rain is forecast, I will email you by 4 p.m. the day before. We can move the planting into the greenhouse and skip the tour in that case. Please send me the final number of adults by Monday so I can prepare visitor badges.

Regards,
Leila`)],[
['Why should the class enter through the east gate?','Work is underway on the west path','The east gate is closer to the bus','The west gate requires visitor badges','Leila says the west path is being resurfaced.'],
['Where will Leila meet the group?','Beside the greenhouse','At the picnic shelter','By the shed tap','The meeting point is beside the greenhouse.'],
['Why is the tour first?','The guide must leave at 11:15','The greenhouse opens at noon','Students need to choose planting tools','The guide’s departure controls the order.'],
['How many groups should Devon form?','Four','Six','Eight','Dividing 24 students into groups of six gives four groups.'],
['What should students wear from home?','Shoes that can get muddy','Gardening gloves','Visitor badges','Gloves are provided, while suitable shoes are requested.'],
['Why does Leila need the adult count?','To prepare visitor badges','To assign gardening tools','To order lunch','Badges are the reason given for the adult count.'],
['','10 a.m.','11:15 a.m.','Noon','Leila proposes a 10 a.m. meeting.'],
['','picnic shelter','east gate','greenhouse','Lunch takes place at the reserved shelter.'],
['','shed','west gate','picnic shelter','The tap is beside the shed.'],
['','tour','planting activity','lunch break','The rain plan skips the tour.'],
['','Monday','October 8','the end of the visit','The adult count is due Monday.']
], 'Hello Leila, we’ll meet you at {q7}. I’ll tell the class that lunch is in the {q8} and bottles can be refilled by the {q9}. If heavy rain is expected, we’ll skip the {q10}. I’ll send the final adult count by {q11}. —Devon'),
reading('workshop-schedule','Choose a workshop','diagram',9,[
paragraph('North Quay Learning Day. Register by Wednesday at 6 p.m. Fees include materials. A star marks a class that requires participants to bring a laptop. The Commons is upstairs with elevator access.'),
{type:'table',headers:['Workshop','Time','Room','Fee','Seats left'],rows:[
['Photo editing ★','9:00–10:30','Studio','$18','3'],['Bike care','9:30–11:00','Garage','$12','6'],['Podcast basics ★','11:00–12:30','Studio','$18','4'],['First aid','11:30–13:00','Commons','$20','2'],['Bookbinding','13:00–14:30','Studio','$15','5'],['Balcony herbs','13:30–15:00','Commons','$10','1']]}],[
['Which class can four friends book together for $12 each?','Bike care','Balcony herbs','First aid','Bike care costs $12 and has six seats.'],
['Where is the 11:30 class held?','Commons','Studio','Garage','First aid begins at 11:30 in the Commons.'],
['What does a star indicate?','Bring a laptop','Materials cost extra','The room is upstairs','The notice defines the star as a laptop requirement.'],
['Which class costs less than $15 and starts after midday?','Balcony herbs','Bookbinding','Bike care','Balcony herbs starts at 13:30 and costs $10.'],
['How much do both laptop workshops cost in total?','$36','$30','$38','Photo editing and Podcast basics each cost $18.'],
['Which class can follow First aid with a 30-minute break?','Balcony herbs','Bookbinding','Podcast basics','First aid ends at 13:00, and Balcony herbs starts at 13:30.'],
['When does registration close?','Wednesday at 6 p.m.','Wednesday at noon','At the first workshop','The deadline is stated at the top of the notice.'],
['Which room hosts two laptop workshops?','Studio','Garage','Commons','Both starred workshops are scheduled in the Studio.']
]),
reading('marsh-restoration','Restoring Willow Marsh','information',10,[
paragraph('Volunteers mapped the marsh every spring for three years. They placed numbered markers at the same points so their water-depth measurements could be compared year to year.','A'),
paragraph('The project team replaced concrete barriers with a shallow slope. The gradual transition lets seasonal floodwater spread into the meadow before slowly draining back.','B'),
paragraph('Instead of planting straight away, the team covered invasive reed patches with reusable opaque fabric. Cutting the light weakened the reeds so native seedlings would have space.','C'),
paragraph('Several visitors worried that the new boardwalk would close their walking route. The team built a gravel detour that remained open throughout construction.','D'),
paragraph('The first summer attracted fewer frogs than expected. Biologists scheduled an evening listening survey the following May because several local species call after dark.','E')],[
['Where is a method for comparing measurements across years described?','A','B','C','A explains that numbered markers kept the measuring locations consistent.'],
['Where is a construction detour mentioned?','D','A','E','D describes the gravel detour.'],
['Where does the passage explain why a survey was scheduled after dark?','E','B','D','E says several frog species call after dark.'],
['Where is a method for blocking light described?','C','B','E','C describes opaque fabric covering the reeds.'],
['Where does the passage describe how floodwater now moves?','B','A','D','B follows the water into the meadow and back.'],
['Where is the boardwalk’s final length listed?','Not stated','C','D','D mentions the boardwalk without specifying its length.'],
['Where is an outcome that fell short of expectations described?','E','C','A','E reports fewer frogs than expected.'],
['Where was planting deliberately delayed?','C','D','A','C says the team treated the reed patches before planting.'],
['Where are residents’ concerns about access described?','D','E','B','D reports worries about a closed walking route.']
]),
reading('market-street','The future of Market Street','viewpoints',13,[
paragraph('The town is considering closing two blocks of Market Street to most vehicles on summer weekends. The draft preserves emergency access and offers a loading window before 10 a.m. Council will decide after collecting public comments.'),
paragraph('Café owner Jules Nguyen supports a trial. On festival days, her café sees more walk-in customers, but she admits festivals attract crowds that ordinary weekends may not. She wants the town to count visitors on comparable weekends before and during a trial.'),
paragraph('Grocer Mateo Ruiz objects to the draft loading window. His produce supplier serves several towns and reaches Market Street around noon. He might support a narrower closure if a loading bay remained reachable from the side street.'),
paragraph('Accessibility advocate Anika Shah supports quieter streets but says some visitors need to be dropped close to their destinations. She proposes two signed drop-off points and a review of the routes from those points before any trial begins.'),
paragraph('Councillor Owen Bell favours a four-week trial followed by a public report. He says the report should track traffic diverted onto nearby streets as well as how people use Market Street. For him, a decision should reflect effects beyond the two blocks.')],[
['What is council considering?','A summer weekend vehicle restriction','A year-round pedestrian district','A festival permit for cafés','The proposal covers two blocks on summer weekends.'],
['What does the draft expressly preserve?','Emergency access','Free parking on side streets','Noon deliveries','Emergency access is stated in the opening paragraph.'],
['Why does Jules qualify her festival comparison?','Festival crowds may differ from ordinary weekend crowds','Her café was closed during the festivals','Festival days already follow the draft delivery schedule','Jules recognizes festivals may draw unusual crowds.'],
['Which measurement does Jules propose?','Visitor counts on comparable weekends','Parking receipts during winter','Travel times for delivery trucks','She requests counts before and during a trial on comparable weekends.'],
['Why does Mateo oppose the loading window?','His supplier typically arrives near noon','The supplier cannot use the garage elevator','It requires deliveries on Sundays','The supplier arrives later than the proposed cutoff.'],
['What could change Mateo’s position?','A loading bay accessible from a side street','An extra café patio permit','An earlier loading cutoff','He explicitly leaves room for a narrower closure with a reachable bay.'],
['What concern shapes Anika’s proposal?','Some visitors need nearby drop-off access','The public report would take too long','The trial would cover too few weekends','Her suggested drop-off points address proximity to destinations.'],
['When does Anika want access routes reviewed?','Before the trial','After the public report','The following summer','She requests the review before the trial begins.'],
['What should Owen’s report include?','Traffic shifted to nearby streets','Individual grocery invoices','Detailed café menus','Owen wants to track diverted traffic.'],
['What do Jules and Owen both support?','Trying a change and collecting evidence','Closing the street permanently now','Using festival sales as the sole measure','Both support a trial with measurement.']
]),
reading('bonus-tool-lending','Tool lending update','bonus',2,[paragraph('Repairs to the Tool Library will delay returns this Friday. If your loan is due Friday, return it on Saturday without a late fee. Saturday pickups will run as scheduled.')],[
['Which group receives an automatic extension?','Borrowers with Friday returns','Everyone collecting a tool Saturday','Borrowers with Saturday returns','Only loans due Friday can be returned Saturday without a late fee.']
])
];
const email: [string,string,string,string,string][] = [
['Bike room access','Your building’s bike room key no longer opens the door. The building manager has asked residents to report access issues.','Explain what happened when you tried your key','Describe how this affects your commute','Ask how to obtain access before tomorrow'],
['An incomplete furniture order','A flat-packed desk arrived without a support bracket. You need the desk for a remote course starting next week.','Identify what arrived and what is missing','Explain the deadline','Request a specific resolution'],
['A changed volunteer shift','A medical appointment conflicts with your Saturday meal service shift. The coordinator can sometimes arrange swaps.','Explain the conflict','Offer two alternative shifts','Ask how to confirm the change'],
['A room for a rehearsal','Your choir’s rehearsal venue is closing for repairs. A neighbour suggested a library meeting room.','Describe the group and proposed date','Ask about sound and booking rules','Explain what equipment you need'],
['A difficult trail crossing','After a storm, water is covering a crossing on a popular trail. The parks office accepts reports from walkers.','Locate the crossing','Describe what you observed','Propose a temporary warning'],
['An unclear utility bill','Your utility bill lists a second service charge after a meter replacement. The previous bill had one charge.','Describe the discrepancy','Provide context about the replacement','Ask for an explanation and next steps'],
['An evening course schedule','You want to enrol in an evening pottery class, but the website lists two different start times.','Explain which class you mean','Describe your scheduling constraint','Ask which time is correct and how to enrol'],
['A reference for a placement','You are applying for a community placement and need a reference from a former supervisor.','Describe the placement and deadline','Remind the supervisor of work you did','Ask whether they can provide a reference'],
['A noisy appliance','A shared laundry machine makes a loud clanging sound during its spin cycle. You are writing to the building caretaker.','Identify the machine and when it makes noise','Explain what you did after hearing it','Ask for an inspection and an update'],
['A delayed library return','A cancelled bus prevented you from returning a borrowed instrument on its due date.','Explain why you missed the due date','Say when you can return it','Ask about late fees or alternatives'],
['A misplaced lunch bag','You left an insulated lunch bag on a coach that arrived downtown this morning.','Describe the bag and your seat','Provide the trip details','Ask how to collect the bag if found'],
['Tickets for the wrong date','You booked museum tickets for the wrong Sunday, and your relatives can only attend the following weekend.','Summarize the booking error','Explain why you need the new date','Ask about an exchange and any fee'],
['A new walking group','You want to start a weekly lunchtime walking group at work and are writing to your office manager.','Describe the plan','Explain how colleagues can participate','Ask permission to publicize it internally'],
['A missing workshop certificate','You completed a safety workshop, but the certificate has not appeared in your account.','Provide workshop details','Explain when you need the certificate','Ask the organizer to check and respond'],
['A block cleanup','Several neighbours want to organize a cleanup and need supplies from the municipal outreach office.','Describe the location and expected turnout','Request specific supplies','Ask about collecting the filled bags'],
['A credit on your account','You paid for the last pool session before it was cancelled. The credit is missing from your recreation account.','Identify the cancellation','Explain what appears in the account','Ask how the credit will be applied'],
['An archive visit','You want to see old neighbourhood maps for a personal research project, but the archive requires appointments.','Explain your research goal','Name the materials you hope to view','Ask about appointment times and photo rules'],
['A crowded pickup area','The pickup area outside your child’s activity centre is regularly crowded. You want management to adjust the process.','Describe the most difficult time','Explain the effect on families','Suggest a specific change'],
['A group grocery delivery','Your co-op wants a weekly produce delivery. A local supplier has asked you to describe the group’s needs.','Describe the co-op and size of the order','Ask about order changes and payment','Suggest a delivery window'],
['An awkward project handoff','You are taking leave before a team project is finished and need a colleague to handle the last step.','Summarize the work completed','Explain the remaining step and deadline','Say where the colleague can find supporting files'],
['An outdoor class refund','An outdoor photography class ended early because of wind, and no replacement date has been announced.','Describe the booking and what took place','Explain which part you missed','Request a replacement or partial refund'],
['A neighbour’s package','A package for a neighbour was delivered to you. You will be away when they usually return from work.','Explain what arrived','Offer two collection arrangements','Ask the neighbour to confirm their preference'],
['A market booth request','You make fabric lunch bags and want to rent a booth at a neighbourhood market for the first time.','Describe your products','Ask about stall fees and setup','Explain any space or display needs'],
['A community newsletter correction','A newsletter printed the wrong meeting location for an upcoming event you organize.','Identify the incorrect information','Supply the correct location','Ask the editor to issue a timely correction'],
['An accessibility request','You have registered for a workshop and would benefit from captions and a seat close to the screen.','Identify the workshop','Describe the accommodations requested','Ask how they will be confirmed']
];
const surveys: [string,string,string,string][] = [
['Library hours','The library can extend staffing by four hours a week.','Open two evenings later','Open on Sunday afternoons'],
['School field trip','The parent council is choosing one funded trip for Grade 8.','A guided science centre visit','A hands-on outdoor ecology day'],
['Office lunch','Your workplace has a budget for a monthly staff lunch.','Rotate local caterers','Offer grocery credits to teams cooking together'],
['Underused station lot','The transit agency wants to reuse an unused station parking area.','Create secure bicycle parking','Create a sheltered pickup zone'],
['Waterfront space','The city has space for one waterfront improvement.','Build a shaded picnic area','Build an accessible kayak launch'],
['Apartment common room','Residents can fund one new use for a vacant room.','Make it a quiet workroom','Make it a reservable activity room'],
['Farmers’ market hours','Vendors can operate on one extra day.','Wednesday after work','Sunday morning'],
['Community arts grant','The council can fund one neighbourhood arts project.','Commission a permanent mural','Run a season of free workshops'],
['Winter sidewalk service','The town is deciding how to use an extra winter maintenance crew.','Clear routes to schools first','Clear routes to transit stops first'],
['Museum interpretation','A museum wants to improve how visitors learn about exhibits.','Loan handheld audio guides','Offer short guided talks throughout the day'],
['Office commuting benefit','Your employer can fund one commuting benefit.','Subsidize monthly transit passes','Install secure bicycle storage and showers'],
['Food bank collection','A food bank is trying to make donating easier.','Place permanent bins at grocery stores','Run monthly staffed collection drives'],
['Pool lane schedule','The recreation centre has one open morning slot.','Offer lane swimming','Offer beginner swim lessons'],
['Park lighting','The parks board will fund lighting in one part of a park.','Light the main walking loop','Light the outdoor basketball courts'],
['Weekend street use','A neighbourhood association wants more weekend public space.','Close a block for an outdoor market','Convert several parking spaces into seating areas'],
['Workshop registration','Your community centre wants to distribute popular class places fairly.','Run a lottery after a registration window','Use first-come, first-served registration'],
['Employee learning budget','Your organization is redesigning its annual learning benefit.','Give employees individual course allowances','Bring instructors in for shared workshops'],
['New visitor map','A downtown group is updating its visitor information.','Print walking maps for local businesses','Create a mobile site with self-guided routes'],
['Local history collection','The historical society can fund one new project.','Digitize old photographs','Record oral histories with longtime residents'],
['After-school activity','Your community centre can add one recurring program for teens.','Open a drop-in homework club','Offer a weekly makerspace session'],
['Shared equipment','A housing co-op wants to spend a small fund on shared items.','Start a tool lending cupboard','Buy folding tables and chairs for events'],
['Transit timetable','Your town can fund extra bus service in one period.','Add early weekday departures','Add later Friday and Saturday departures'],
['Community orchard harvest','The community orchard needs a plan for distributing fruit.','Hold a public pick-your-own day','Have volunteers deliver packed fruit to local organizations'],
['Work meeting policy','Your workplace wants to reduce meeting overload.','Set one meeting-free day every week','Require written agendas and shorter time slots'],
['Street tree planting','Your city can plant fifty street trees this season.','Concentrate trees along one busy walking corridor','Distribute trees across several residential streets']
];
export const writingBank:Writing[] = [
  ...email.map(([title,scenario,...instructions],i):Writing=>({schemaVersion:1,skill:'writing',format:'email',id:'email-'+(i+1),title,scenario,instructions:['Write an email of 150–200 words.',...instructions],minutes:27})),
  ...surveys.map(([title,scenario,first,second],i):Writing=>({schemaVersion:1,skill:'writing',format:'survey',id:'survey-'+(i+1),title,scenario,options:[first,second],instructions:['Write 150–200 words. State your preferred option and justify your choice with specific reasons and examples.'],minutes:26}))
];
export const bank = [...readingBank,...writingBank];
