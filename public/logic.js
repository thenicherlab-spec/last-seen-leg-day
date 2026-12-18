/* LAST SEEN: LEG DAY — deterministic investigation logic.
   No runtime AI. Every joke is computed from the lifter's own Hevy log,
   relative to their own history. Not medical or coaching advice.
   Works in the browser (window.LastSeen) and in Node (module.exports). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LastSeen = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DAY = 86400000;

  // Muscle groups we are willing to put on a wanted poster.
  // Cardio / full body / neck etc. are deliberately excluded:
  // nobody gets shamed for not training neck.
  var POSTER_MUSCLES = ['chest','lats','upper_back','lower_back','shoulders','biceps','triceps',
    'forearms','abdominals','quadriceps','hamstrings','glutes','calves','traps','adductors','abductors'];
  var MUSCLE_LABEL = { upper_back:'Upper back', lower_back:'Lower back', abdominals:'Abs',
    quadriceps:'Quads', lats:'Lats' };
  function muscleLabel(m){ return MUSCLE_LABEL[m] || (m||'').replace(/_/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase();}); }

  function hash(s){ var h=0; for(var i=0;i<String(s).length;i++){ h=((h<<5)-h+String(s).charCodeAt(i))|0; } return Math.abs(h); }
  function pick(arr, seed){ return arr[hash(seed) % arr.length]; }
  function num(v){ var n = Number(v); return isFinite(n) ? n : null; }
  function daysBetween(a,b){ return Math.max(0, Math.floor((b-a)/DAY)); }
  function fmtDate(t){ return new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}); }
  function roundLoad(kg){ if(kg==null) return null; var r = kg<20 ? Math.round(kg*2)/2 : Math.round(kg/2.5)*2.5; return Math.max(r, 2.5); }
  function trim(n){ return n==null ? '' : (Math.round(n*10)/10).toString().replace(/\.0$/,''); }

  function templateMap(templates){
    var m = {};
    (templates||[]).forEach(function(t){
      if(!t || t.id==null) return;
      m[String(t.id)] = {
        id: String(t.id),
        title: t.title || t.name || 'Unknown exercise',
        primary: t.primary_muscle_group || t.muscle_group || null,
        secondary: t.secondary_muscle_groups || t.other_muscles || [],
        type: t.type || t.exercise_type || null
      };
    });
    return m;
  }

  function workoutTime(w){
    var v = w.start_time || w.startTime || w.created_at || w.createdAt || w.end_time;
    var t = v ? Date.parse(v) : NaN;
    return isFinite(t) ? t : null;
  }
  function workingSets(sets){
    return (sets||[]).filter(function(s){ return s && (s.type||'normal') !== 'warmup'; });
  }
  function topSet(sets){
    var best = null;
    workingSets(sets).forEach(function(s){
      var w = num(s.weight_kg), r = num(s.reps);
      var score = (w||0)*1000 + (r||0);
      if(!best || score > best._score) best = { weight_kg:w, reps:r, duration_seconds:num(s.duration_seconds), _score:score };
    });
    if(best) delete best._score;
    return best;
  }

  var COLD_LINES = [
    'Family is worried.',
    'No note. No forwarding address.',
    'The rack has been dusted twice since.',
    'Witnesses describe a quiet, heavy presence.',
    'Its locker is exactly as it left it.',
    'Search parties were mentioned. Never organised.'
  ];
  var WANTED_LINES = [
    'Approach with a light warm-up.',
    'Do not attempt a personal record on sight.',
    'Known to respond well to being remembered.',
    'Reward: walking downstairs, slowly, tomorrow.'
  ];

  function analyze(workouts, templates, now){
    now = now || Date.now();
    var tmap = templateMap(templates);
    var clean = (workouts||[])
      .map(function(w){ return { t: workoutTime(w), title: w.title||'Workout', exercises: w.exercises||[] }; })
      .filter(function(w){ return w.t && w.t <= now + DAY; })
      .sort(function(a,b){ return b.t - a.t; });

    var ex = {}, muscles = {};
    clean.forEach(function(w){
      (w.exercises||[]).forEach(function(e){
        var id = String(e.exercise_template_id || e.exerciseTemplateId || e.title || 'unknown');
        var tpl = tmap[id] || { id:id, title:e.title||'Unknown exercise', primary:null, secondary:[] };
        var sets = workingSets(e.sets);
        if(!sets.length) return;
        var r = ex[id] || (ex[id] = { id:id, title:e.title||tpl.title, primary:tpl.primary,
          sessions:0, totalSets:0, firstSeen:w.t, lastSeen:w.t, lastTop:null, bestTop:null,
          recent14:0, recent28:0, dates:[] });
        r.sessions++; r.totalSets += sets.length; r.dates.push(w.t);
        if(w.t < r.firstSeen) r.firstSeen = w.t;
        var top = topSet(e.sets);
        if(w.t >= r.lastSeen){ r.lastSeen = w.t; r.lastTop = top; r.lastWorkoutTitle = w.title; }
        if(top && (!r.bestTop || (top.weight_kg||0) > (r.bestTop.weight_kg||0))) r.bestTop = top;
        var d = daysBetween(w.t, now);
        if(d <= 14) r.recent14++;
        if(d <= 28) r.recent28++;

        if(tpl.primary && POSTER_MUSCLES.indexOf(tpl.primary) >= 0){
          var m = muscles[tpl.primary] || (muscles[tpl.primary] = { id:tpl.primary,
            label:muscleLabel(tpl.primary), lastSeen:w.t, sets28:0, setsAll:0, exercises:{} });
          if(w.t > m.lastSeen) m.lastSeen = w.t;
          m.setsAll += sets.length;
          if(d <= 28) m.sets28 += sets.length;
          m.exercises[r.title] = true;
        }
        (tpl.secondary||[]).forEach(function(s){
          if(muscles[s] && d <= 28) muscles[s].sets28 += sets.length * 0.5;
        });
      });
    });

    var exercises = Object.keys(ex).map(function(k){
      var r = ex[k];
      r.daysMissing = daysBetween(r.lastSeen, now);
      r.lastSeenLabel = fmtDate(r.lastSeen);
      r.caseScore = r.daysMissing + Math.min(r.sessions,10)*5 +
        (r.lastTop && r.lastTop.weight_kg >= 80 ? 15 : 0);
      r.line = pick(COLD_LINES, r.title);
      r.wearing = r.lastTop && r.lastTop.weight_kg
        ? 'Was wearing ' + trim(r.lastTop.weight_kg) + ' kg' + (r.lastTop.reps ? ' × ' + r.lastTop.reps : '') + '.'
        : (r.lastTop && r.lastTop.reps ? 'Last seen doing ' + r.lastTop.reps + ' reps, unassisted.' : 'Left very little behind.');
      return r;
    });

    // A cold case needs a history: done at least twice, gone at least 3 weeks.
    // One-offs from a hotel gym in 2024 are not missing persons.
    var cold = exercises.filter(function(r){ return r.sessions >= 2 && r.daysMissing >= 21; })
      .sort(function(a,b){ return b.caseScore - a.caseScore; });

    var muscleList = Object.keys(muscles).map(function(k){
      var m = muscles[k];
      m.daysMissing = daysBetween(m.lastSeen, now);
      m.lastSeenLabel = fmtDate(m.lastSeen);
      m.sets28 = Math.round(m.sets28);
      m.knownAssociates = Object.keys(m.exercises).slice(0,3);
      m.line = pick(WANTED_LINES, m.id);
      return m;
    });
    var wanted = muscleList.filter(function(m){ return m.daysMissing >= 14; })
      .sort(function(a,b){ return b.daysMissing - a.daysMissing; });
    var mostTrained = muscleList.slice().sort(function(a,b){ return b.sets28 - a.sets28; })[0] || null;

    var poi = exercises.filter(function(r){ return r.recent14 >= 2; })
      .sort(function(a,b){ return (b.recent14-a.recent14) || (b.recent28-a.recent28) || (b.sessions-a.sessions); })[0] || null;

    // Evidence wall
    var gaps = [];
    for(var i=0;i<clean.length-1;i++) gaps.push(daysBetween(clean[i+1].t, clean[i].t));
    var longestGap = gaps.length ? Math.max.apply(null, gaps) : 0;
    var last28 = clean.filter(function(w){ return daysBetween(w.t, now) <= 28; });
    var legDays28 = last28.filter(function(w){
      return (w.exercises||[]).some(function(e){
        var tpl = tmap[String(e.exercise_template_id||'')];
        return tpl && ['quadriceps','hamstrings','glutes','calves'].indexOf(tpl.primary) >= 0;
      });
    }).length;
    var upperSets = 0, lowerSets = 0;
    muscleList.forEach(function(m){
      if(['quadriceps','hamstrings','glutes','calves'].indexOf(m.id) >= 0) lowerSets += m.sets28;
      else upperSets += m.sets28;
    });

    var rescue = buildRescue(cold);

    return {
      generatedAt: now,
      workoutCount: clean.length,
      firstWorkout: clean.length ? clean[clean.length-1].t : null,
      lastWorkout: clean.length ? clean[0].t : null,
      enoughEvidence: clean.length >= 3,
      leadCase: cold[0] || null,
      coldCases: cold.slice(0,6),
      wanted: wanted.slice(0,4),
      personOfInterest: poi,
      mostTrained: mostTrained,
      rescue: rescue,
      evidence: {
        workouts28: last28.length,
        legDays28: legDays28,
        longestGap: longestGap,
        upperSets28: upperSets,
        lowerSets28: lowerSets,
        exercisesTracked: exercises.length,
        openCases: cold.length,
        ratio: lowerSets > 0 ? Math.round(upperSets/lowerSets*10)/10 : null
      }
    };
  }

  function buildRescue(cold){
    if(!cold.length) return null;
    var chosen = [], heavyUsed = false;
    cold.forEach(function(r){
      if(chosen.length >= 5) return;
      var heavy = r.lastTop && r.lastTop.weight_kg >= 80;
      // One heavy compound per rescue. This is a reunion, not a punishment.
      if(heavy && heavyUsed) return;
      if(heavy) heavyUsed = true;
      var pct = r.daysMissing > 60 ? 0.65 : (r.daysMissing > 30 ? 0.70 : 0.75);
      var lastKg = r.lastTop ? r.lastTop.weight_kg : null;
      var kg = lastKg ? roundLoad(lastKg * pct) : null;
      var lastReps = r.lastTop && r.lastTop.reps ? r.lastTop.reps : 8;
      var reps = Math.min(12, Math.max(5, lastReps + 2));
      var sets = heavy ? 3 : 2;
      chosen.push({
        exercise_template_id: r.id, title: r.title, daysMissing: r.daysMissing,
        lastKg: lastKg, lastReps: r.lastTop ? r.lastTop.reps : null,
        kg: kg, reps: reps, sets: sets, pct: Math.round(pct*100),
        rest_seconds: heavy ? 150 : 90,
        note: 'Missing ' + r.daysMissing + ' days. Re-entry at ' + Math.round(pct*100) +
              '% of last logged top set. Adjust freely — you know your body, the board only knows the log.'
      });
    });
    return {
      title: 'LAST SEEN — Rescue Mission',
      notes: 'Built by LAST SEEN: LEG DAY from your own Hevy log. Re-entry loads are deliberately ' +
             'below your last logged top sets. Warm up, adjust anything, skip anything that hurts. ' +
             'Not medical or coaching advice.',
      exercises: chosen
    };
  }

  /* ---------------- Demo evidence ----------------
     A clearly fictional lifter ("Alex"), generated relative to today so the
     board always reads the same. Upper body: devoted. Legs: a rumour. */
  function demoData(now){
    now = now || Date.now();
    var base = now - 3600000; // exact day offsets, whatever the timezone
    var T = [
      ['DEMO_BENCH','Bench Press (Barbell)','chest',['triceps','shoulders']],
      ['DEMO_INCLINE','Incline Bench Press (Dumbbell)','chest',['shoulders']],
      ['DEMO_LATPULL','Lat Pulldown (Cable)','lats',['biceps']],
      ['DEMO_ROW','Seated Cable Row','upper_back',['biceps']],
      ['DEMO_OHP','Overhead Press (Barbell)','shoulders',['triceps']],
      ['DEMO_LATERAL','Lateral Raise (Dumbbell)','shoulders',[]],
      ['DEMO_CURL','Bicep Curl (Dumbbell)','biceps',[]],
      ['DEMO_TRICEPS','Triceps Pushdown (Cable)','triceps',[]],
      ['DEMO_DEADLIFT','Deadlift (Barbell)','hamstrings',['glutes','lower_back']],
      ['DEMO_SQUAT','Squat (Barbell)','quadriceps',['glutes']],
      ['DEMO_LEGCURL','Seated Leg Curl (Machine)','hamstrings',[]],
      ['DEMO_CALF','Standing Calf Raise (Machine)','calves',[]],
      ['DEMO_HIPTHRUST','Hip Thrust (Barbell)','glutes',['hamstrings']],
      ['DEMO_CRUNCH','Cable Crunch','abdominals',[]],
      ['DEMO_FACEPULL','Face Pull (Cable)','shoulders',['traps']],
      ['DEMO_PULLUP','Pull Up','lats',['biceps']]
    ].map(function(a){ return { id:a[0], title:a[1], primary_muscle_group:a[2], secondary_muscle_groups:a[3] }; });

    // [id, daysAgo[], topKg, topReps, sets]
    var S = [
      ['DEMO_BENCH',[1,4,7,10,14,17,21,24,28,35,42,49,56,63,70,84,98,112],100,5,4],
      ['DEMO_INCLINE',[1,7,14,21,28,42,56,70,84],32,10,3],
      ['DEMO_TRICEPS',[1,10,17,24,35,49,63],35,12,3],
      ['DEMO_LATPULL',[2,8,15,22,29,43,57,71,85],70,10,4],
      ['DEMO_ROW',[2,15,29,43,57,71],65,10,3],
      ['DEMO_CURL',[2,8,15,22,36,50,64],16,12,3],
      ['DEMO_PULLUP',[8,22,36,50],null,8,3],
      ['DEMO_OHP',[3,10,17,24,38,52,66],55,6,4],
      ['DEMO_LATERAL',[3,7,10,14,17,24,31,45],12,15,3],
      ['DEMO_FACEPULL',[34,48,62,76],25,15,3],
      ['DEMO_SQUAT',[41,55,69,84,98,112],120,5,4],
      ['DEMO_LEGCURL',[58,72,86,100],55,10,3],
      ['DEMO_HIPTHRUST',[67,81,95],110,8,3],
      ['DEMO_DEADLIFT',[73,87,101,115,130],140,3,3],
      ['DEMO_CRUNCH',[82,96,110],35,12,3],
      ['DEMO_CALF',[96,110,124],60,12,3]
    ];
    var titles = {}; T.forEach(function(t){ titles[t.id]=t.title; });
    var byDay = {};
    S.forEach(function(s){
      s[1].forEach(function(d, idx){
        var sets = [];
        for(var i=0;i<s[4];i++){
          // Slight, believable drift on older sessions; last session is exact.
          var kg = s[2]==null ? null : Math.max(2.5, Math.round((s[2] - idx*1.25 - (i>0?5:0))/2.5)*2.5);
          sets.push({ type:'normal', weight_kg:kg, reps: Math.max(3, s[3] - (i>1?1:0)) });
        }
        (byDay[d] = byDay[d] || []).push({ exercise_template_id:s[0], title:titles[s[0]], sets:sets });
      });
    });
    var workouts = Object.keys(byDay).map(function(d){
      var t = base - Number(d)*DAY;
      var legs = byDay[d].some(function(e){ return /Deadlift|Squat|Calf|Leg Curl|Hip Thrust/.test(e.title); });
      return { id:'demo-'+d, title: legs ? 'Legs (allegedly)' : 'Upper body, again',
        start_time:new Date(t).toISOString(), end_time:new Date(t+3600000).toISOString(),
        exercises:byDay[d] };
    }).sort(function(a,b){ return Date.parse(b.start_time)-Date.parse(a.start_time); });
    return { workouts:workouts, templates:T, user:{ username:'alex_demo', demo:true } };
  }

  return { analyze:analyze, demoData:demoData, buildRescue:buildRescue,
           muscleLabel:muscleLabel, trim:trim, fmtDate:fmtDate, roundLoad:roundLoad };
});
