% Independent SI verification of the motion after the selector
cfg = jsondecode(fileread('inputs.json'));
p = cfg.params;
B = [0;0;p.B];
E = [0;p.E;0];
vx = p.E / p.B;
v = [vx;0;p.ratio*vx];
assert(norm(E+cross(v,B)) < 1e-10*p.E);
tEnd = p.L / v(3);
scale = [vx/(p.qm*p.B); vx/(p.qm*p.B); p.L; vx; vx; v(3)];
opts = odeset('RelTol',1e-11,'AbsTol',1e-12*scale);
[t,y] = ode45(@(t,s)[s(4:6);p.qm*cross(s(4:6),B)], ...
    linspace(0,tEnd,cfg.count),[zeros(3,1);v],opts);
assert(abs(y(end,3)-p.L) < p.L*1e-8);
assert(max(abs(vecnorm(y(:,4:6),2,2)-norm(v))) < norm(v)*1e-8);
out = struct('samples',[t,y],'version',version);
fid = fopen('numeric.json','w');
assert(fid>=0);
fprintf(fid,'%s',jsonencode(out));
fclose(fid);
% Allow the R2021b add-on registry worker to finish reading its XML before exit.
pause(1)
